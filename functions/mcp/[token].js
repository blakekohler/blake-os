// Claude connector (MCP, Streamable HTTP, stateless JSON). Add https://blake-os.pages.dev/mcp/<MCP_TOKEN>
// as a custom connector in Claude. The site has no login, so the secret path is the only gate.
import '../../public/config.js';
import '../../public/exercises.js';
import { backRow, saveBack, backBrief, backStats, BACK_REGIONS, BACK_TRIGGERS, BACK_DID } from '../../lib/back.js';
import { goalProgress, goalYears, logGoal, weightPhase } from '../../lib/goals.js';

const CONFIG = globalThis.CONFIG;
const EXERCISES = globalThis.EXERCISES;
const USER = 'blake';
const TZ = 'America/Denver';
const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];

const INSTRUCTIONS = `Blake's Life OS: daily checklist (with weekly and monthly rhythms), workouts (sets, PRs, progression), food (calories/macros), study log, back flare log, daily work summary, weight (cut to the goal, then build back up with muscle), yearly goals, a spiritual journal (prayer, scriptures, fasting, ministering) and Blake's deacons quorum (he's the deacons quorum advisor).
Dates are YYYY-MM-DD in Mountain time; leave date out for today. Don't assume today's date or weekday: every tool result includes "today", so read it from there (call get_day if you need it).
For meals, estimate calories and macros yourself from what Blake describes, then call log_meal.
For lifting, call get_workout first so you use the program's exercise names and know what to suggest.
To-dos are not here: they live in Blake's "The List" artifact.`;

// ── helpers ──
function today() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
}
// "Saturday, Dec 5, 2026"
function longDate(d) {
  return new Date(d + 'T12:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
}
function dateArg(d) {
  if (!d) return today();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new UserError(`Date must be YYYY-MM-DD, got "${d}"`);
  return d;
}
function shiftDate(d, days) {
  const t = new Date(d + 'T12:00:00Z');
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}
class UserError extends Error {}

// Program exercises: [{ id, name, day, cfg }]
const PROGRAM = [];
const isDaily = day => !!(CONFIG.workoutDays[day] && CONFIG.workoutDays[day].daily);
for (const [day, d] of Object.entries(CONFIG.workoutDays)) {
  for (const ex of d.exercises) {
    PROGRAM.push({ id: ex.ex, name: (EXERCISES[ex.ex] && EXERCISES[ex.ex].name) || ex.ex, day, cfg: ex });
  }
}
function findExercise(q) {
  const s = String(q || '').toLowerCase().trim();
  const norm = x => x.toLowerCase().replace(/[^a-z0-9]/g, '');
  const exact = PROGRAM.filter(e => e.id === s || e.name.toLowerCase() === s || norm(e.name) === norm(s));
  if (exact.length) return exact[0];
  const partial = PROGRAM.filter(e => norm(e.name).includes(norm(s)) || norm(s).includes(norm(e.name)));
  if (partial.length === 1) return partial[0];
  const names = (partial.length ? partial : PROGRAM).map(e => e.name);
  throw new UserError(`No single exercise matches "${q}". Use one of: ${[...new Set(names)].join(', ')}`);
}
const CHECKLIST = CONFIG.checklist.flatMap(block => block.tasks.map(task => ({ block: block.name, task, m: (CONFIG.taskMeta || {})[task] || {} })));
// Day-specific tasks (church) only count on their weekdays; weekly and monthly ones are reported separately
const appliesOn = (t, date) => !t.m.monthly && !t.m.weekly && (!t.m.days || t.m.days.includes(new Date(date + 'T12:00:00Z').getUTCDay()));
// Weekly tasks: done any day Sunday–Saturday of the date's week. Monthly: any day that month.
async function periodic(db, date) {
  const week = shiftDate(date, -new Date(date + 'T12:00:00Z').getUTCDay());
  const out = [];
  for (const [i, t] of CHECKLIST.entries()) {
    if (!t.m.weekly && !t.m.monthly) continue;
    const [from, to] = t.m.weekly ? [week, shiftDate(week, 6)] : [date.slice(0, 7) + '-01', date.slice(0, 7) + '-31'];
    const r = await db.prepare(`SELECT MAX(date) AS d FROM checklist WHERE user = ? AND task_index = ? AND done = 1 AND date BETWEEN ? AND ?`).bind(USER, i, from, to).first();
    out.push({ task: t.task, every: t.m.weekly ? 'week (Sun–Sat)' : 'month', done_on: r.d || null });
  }
  return out;
}

function fmtSet(r, inputs) {
  if (inputs === 'reps') return `${r.reps ?? '-'}`;
  if (inputs === 'time') return `${r.seconds ?? '-'}s`;
  if (inputs === 'carry') return `${r.weight ?? '-'} lb x ${r.seconds ?? '-'}s`;
  return `${r.weight ?? '-'} x ${r.reps ?? '-'}`;
}

// Per-set PR scoring, same as the app's setScore()
function setScore(r, inputs) {
  const e1rm = (w, n) => w ? Math.round(w * (1 + (n || 0) / 30)) : 0;
  return inputs === 'reps' ? (r.reps || 0) : inputs === 'time' ? (r.seconds || 0)
    : inputs === 'carry' ? (r.weight || 0) * 1000 + (r.seconds || 0) : e1rm(r.weight, r.reps) * 1000 + (r.weight || 0);
}

// Same double-progression rules as the app (index.html suggestion())
function suggestion(cfg, sets) {
  if (!sets || !sets.length) {
    const was = cfg.old ? ` (old best ${cfg.old})` : '';
    if (cfg.inputs === 'weight' && cfg.start) return `Start at ${cfg.start} lb${was}, ${cfg.range ? cfg.range[0] : 8}+ reps with 2 left in the tank.`;
    if (cfg.inputs === 'carry' && cfg.start) return `Start at ${cfg.start} lb${was} for 30s with good posture.`;
    if (cfg.inputs === 'weight') return `First time: pick a weight you can do ${cfg.range ? cfg.range[0] : 8} reps with 2 left in the tank.`;
    if (cfg.inputs === 'carry') return 'First time: pick a bell you can carry 30s with good posture.';
    return 'First time: log what you get as a baseline.';
  }
  if (cfg.inputs === 'reps') return `Beat ${Math.max(0, ...sets.map(r => r.reps || 0))} reps on the best set.`;
  if (cfg.inputs === 'time') return `Aim for ${Math.max(0, ...sets.map(r => r.seconds || 0)) + 5}s.`;
  const top = Math.max(0, ...sets.map(r => r.weight || 0));
  if (cfg.inputs === 'carry') {
    const allLong = sets.length >= cfg.sets && sets.every(r => (r.weight || 0) === top && (r.seconds || 0) >= 40);
    return allLong ? `Go up: next bell above ${top} lb.` : `Same bell (${top} lb), aim for +5s.`;
  }
  const [lo, hi] = cfg.range || [8, 12];
  const allTop = sets.length >= cfg.sets && sets.every(r => (r.weight || 0) === top && (r.reps || 0) >= hi);
  if (allTop) return cfg.kb ? `Go up: next bell above ${top} lb, aim ${lo}+ reps.` : `Go up to ${top + cfg.step} lb, aim ${lo}+ reps.`;
  const minReps = Math.min(...sets.filter(r => (r.weight || 0) === top).map(r => r.reps || 0));
  return `Stay at ${top} lb, aim for ${Math.min(minReps + 1, hi)} reps (goal: ${hi} on every set).`;
}

async function nextWorkoutDay(db, date) {
  const { results } = await db.prepare(
    `SELECT date, workout_day FROM lift_sessions WHERE user = ? ORDER BY date`
  ).bind(USER).all();
  const todayRow = results.find(r => r.date === date);
  if (todayRow && CONFIG.workoutDays[todayRow.workout_day] && !isDaily(todayRow.workout_day)) return { day: todayRow.workout_day, why: 'already started today' };
  const cycle = CONFIG.workoutCycle;
  const sched = CONFIG.workoutSchedule && CONFIG.workoutSchedule[new Date(date + 'T12:00:00Z').getUTCDay()];
  if (sched && sched !== 'weights' && CONFIG.workoutDays[sched]) return { day: sched, why: 'scheduled for this weekday (no lift today: swim, PT and a 30-min walk)' };
  const past = results.filter(r => r.date < date && cycle.includes(r.workout_day));
  if (!past.length) return { day: cycle[0], why: 'start of the cycle' };
  const last = past[past.length - 1];
  return { day: cycle[(cycle.indexOf(last.workout_day) + 1) % cycle.length], why: `last was ${CONFIG.workoutDays[last.workout_day].name} on ${last.date}` };
}

async function journalAdd(db, date, kind, task, data) {
  await db.prepare(`INSERT INTO journal (user, date, kind, task, data, created_at) VALUES (?, ?, ?, ?, ?, ?)`)
    .bind(USER, date, kind, task, JSON.stringify(data), new Date().toISOString()).run();
}
async function checkByName(db, date, name) {
  const i = CHECKLIST.findIndex(t => t.task === name);
  if (i < 0) return;
  await db.prepare(`INSERT INTO checklist (user, date, task_index, done) VALUES (?, ?, ?, 1) ON CONFLICT(user, date, task_index) DO UPDATE SET done = 1`).bind(USER, date, i).run();
}
async function quorumEvent(db, date, kind) {
  const r = await db.prepare(`SELECT data FROM quorum_events WHERE user = ? AND date = ? AND kind = ?`).bind(USER, date, kind).first();
  return r ? JSON.parse(r.data) : {};
}
async function quorumSave(db, date, kind, data) {
  await db.prepare(`INSERT INTO quorum_events (user, date, kind, data, updated_at) VALUES (?, ?, ?, ?, ?)
    ON CONFLICT(user, date, kind) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`).bind(USER, date, kind, JSON.stringify(data), new Date().toISOString()).run();
}
// Scripture position (same rules as the app): next chapter, verse ranges continue, books roll over
const BOM = [['1 Nephi', 22], ['2 Nephi', 33], ['Jacob', 7], ['Enos', 1], ['Jarom', 1], ['Omni', 1], ['Words of Mormon', 1], ['Mosiah', 29], ['Alma', 63], ['Helaman', 16], ['3 Nephi', 30], ['4 Nephi', 1], ['Mormon', 9], ['Ether', 15], ['Moroni', 10]];
const BOM_TOTAL = BOM.reduce((t, b) => t + b[1], 0);
const ALIAS = { '1 ne': '1 Nephi', '2 ne': '2 Nephi', 'jac': 'Jacob', 'w of m': 'Words of Mormon', 'wom': 'Words of Mormon', 'mos': 'Mosiah', 'hel': 'Helaman', '3 ne': '3 Nephi', '4 ne': '4 Nephi', 'morm': 'Mormon', 'eth': 'Ether', 'moro': 'Moroni', 'dc': 'D&C', 'd&c': 'D&C' };
function parseRef(s) {
  const m = String(s).trim().match(/^(.+?)\s*(\d+)(?::(\d+)(?:\s*[-–]\s*(\d+))?)?$/);
  if (!m) return null;
  const raw = m[1].replace(/\.$/, '').trim(), key = raw.toLowerCase();
  const book = ALIAS[key] || (BOM.find(b => b[0].toLowerCase() === key) || [raw.replace(/\b\w/g, c => c.toUpperCase())])[0];
  return { book, ch: Number(m[2]), v2: m[4] ? Number(m[4]) : (m[3] ? Number(m[3]) : null) };
}
function nextRef(s) {
  const r = parseRef(s);
  if (!r) return null;
  if (r.v2) return `${r.book} ${r.ch}:${r.v2 + 1}`;
  const i = BOM.findIndex(b => b[0] === r.book);
  if (i >= 0 && r.ch >= BOM[i][1]) return i + 1 < BOM.length ? `${BOM[i + 1][0]} 1` : '1 Nephi 1';
  return `${r.book} ${r.ch + 1}`;
}
function bomAt(s) { const r = parseRef(s), i = r ? BOM.findIndex(b => b[0] === r.book) : -1; return i < 0 ? null : BOM.slice(0, i).reduce((t, b) => t + b[1], 0) + r.ch; }

// ── tools ──
const TOOLS = {
  get_day: {
    description: 'Everything logged for a day: checklist progress, meals and macros vs targets, workout sets, study and weight.',
    inputSchema: { type: 'object', properties: { date: { type: 'string', description: 'YYYY-MM-DD, default today' } } },
    async run(db, a) {
      const date = dateArg(a.date);
      const [cl, meals, sets, study, weight, session, back, work] = await Promise.all([
        db.prepare(`SELECT task_index, done FROM checklist WHERE user = ? AND date = ?`).bind(USER, date).all(),
        db.prepare(`SELECT id, name, calories, protein, carbs, fat FROM food_log WHERE user = ? AND date = ? ORDER BY id`).bind(USER, date).all(),
        db.prepare(`SELECT exercise, set_num, weight, reps, seconds FROM lift_sets WHERE user = ? AND date = ? ORDER BY exercise, set_num`).bind(USER, date).all(),
        db.prepare(`SELECT id, subject, minutes, notes FROM study_log WHERE user = ? AND date = ? ORDER BY id`).bind(USER, date).all(),
        db.prepare(`SELECT date, value FROM weight_log WHERE user = ? AND date <= ? ORDER BY date DESC LIMIT 1`).bind(USER, date).first(),
        db.prepare(`SELECT workout_day FROM lift_sessions WHERE user = ? AND date = ?`).bind(USER, date).first(),
        db.prepare(`SELECT * FROM back_log WHERE user = ? AND date = ?`).bind(USER, date).first(),
        db.prepare(`SELECT summary, source FROM work_log WHERE user = ? AND date = ?`).bind(USER, date).first()
      ]);
      const done = new Set(cl.results.filter(r => r.done).map(r => r.task_index));
      const totals = meals.results.reduce((t, m) => ({ calories: t.calories + m.calories, protein: t.protein + m.protein, carbs: t.carbs + m.carbs, fat: t.fat + m.fat }), { calories: 0, protein: 0, carbs: 0, fat: 0 });
      const byEx = {};
      for (const s of sets.results) {
        const ex = PROGRAM.find(e => e.name === s.exercise);
        (byEx[s.exercise] = byEx[s.exercise] || []).push(fmtSet(s, ex ? ex.cfg.inputs : 'weight'));
      }
      return {
        date: longDate(date),
        checklist: (() => {
          const idx = CHECKLIST.map((t, i) => ({ ...t, i })).filter(t => appliesOn(t, date));
          return { done: idx.filter(t => done.has(t.i)).length, total: idx.length, remaining: idx.filter(t => !done.has(t.i)).map(t => `${t.block}: ${t.task}`) };
        })(),
        weekly_and_monthly: await periodic(db, date),
        journal: (await db.prepare(`SELECT kind, task, data FROM journal WHERE user = ? AND date = ? AND kind != 'skip' ORDER BY id`).bind(USER, date).all()).results.map(j => ({ kind: j.kind, ...JSON.parse(j.data) })),
        fast: await db.prepare(`SELECT started_at, intents FROM fasts WHERE user = ? AND ended_at IS NULL`).bind(USER).first(),
        food: { ...totals, targets: CONFIG.nutrition, meals: meals.results },
        workout: session ? { day: CONFIG.workoutDays[session.workout_day]?.name || session.workout_day, sets: byEx } : null,
        study: { total_minutes: study.results.reduce((t, s) => t + s.minutes, 0), entries: study.results },
        weight: weight ? { lbs: weight.value, on: weight.date, ...(await weightPhase(db, USER, CONFIG)) } : null,
        back: back ? backBrief(backRow(back)) : 'not logged',
        work: work ? work.summary : 'no summary yet'
      };
    }
  },

  get_summary: {
    description: 'Day-by-day totals for the last N days: calories, protein, study minutes, lift day and weight.',
    inputSchema: { type: 'object', properties: { days: { type: 'integer', description: 'Default 7, max 60' } } },
    async run(db, a) {
      const days = Math.min(Math.max(a.days || 7, 1), 60);
      const to = today(), from = shiftDate(to, 1 - days);
      const q = sql => db.prepare(sql).bind(USER, from, to).all().then(r => r.results);
      const [food, study, lifts, weights] = await Promise.all([
        q(`SELECT date, SUM(calories) calories, SUM(protein) protein FROM food_log WHERE user = ? AND date BETWEEN ? AND ? GROUP BY date`),
        q(`SELECT date, SUM(minutes) minutes FROM study_log WHERE user = ? AND date BETWEEN ? AND ? GROUP BY date`),
        q(`SELECT date, workout_day FROM lift_sessions WHERE user = ? AND date BETWEEN ? AND ?`),
        q(`SELECT date, value FROM weight_log WHERE user = ? AND date BETWEEN ? AND ?`)
      ]);
      const rows = [];
      for (let d = from; d <= to; d = shiftDate(d, 1)) {
        const f = food.find(r => r.date === d), s = study.find(r => r.date === d);
        const l = lifts.find(r => r.date === d), w = weights.find(r => r.date === d);
        rows.push({ date: d, weekday: longDate(d).split(',')[0], calories: f?.calories ?? null, protein: f?.protein ?? null, study_minutes: s?.minutes ?? 0,
          lift: l ? (CONFIG.workoutDays[l.workout_day]?.name || 'yes') : null, weight: w?.value ?? null });
      }
      return { targets: CONFIG.nutrition, days: rows };
    }
  },

  log_meal: {
    description: 'Log a meal. Estimate calories and macros yourself from the description (typical US portions; be accurate, not generous).',
    inputSchema: {
      type: 'object',
      properties: {
        name: { type: 'string', description: 'Short meal name, e.g. "3 eggs, toast, protein shake"' },
        calories: { type: 'integer' }, protein: { type: 'integer' }, carbs: { type: 'integer' }, fat: { type: 'integer' },
        date: { type: 'string', description: 'YYYY-MM-DD, default today' }
      },
      required: ['name', 'calories', 'protein', 'carbs', 'fat']
    },
    async run(db, a) {
      const date = dateArg(a.date);
      const { meta } = await db.prepare(
        `INSERT INTO food_log (user, date, name, calories, protein, carbs, fat, source) VALUES (?, ?, ?, ?, ?, ?, ?, 'ai')`
      ).bind(USER, date, a.name, Math.round(a.calories || 0), Math.round(a.protein || 0), Math.round(a.carbs || 0), Math.round(a.fat || 0)).run();
      const t = await db.prepare(`SELECT SUM(calories) calories, SUM(protein) protein FROM food_log WHERE user = ? AND date = ?`).bind(USER, date).first();
      return { logged: { id: meta.last_row_id, date, name: a.name }, day_total: t, targets: CONFIG.nutrition };
    }
  },

  delete_meal: {
    description: 'Delete a logged meal by id (ids come from get_day).',
    inputSchema: { type: 'object', properties: { id: { type: 'integer' } }, required: ['id'] },
    async run(db, a) {
      const { meta } = await db.prepare(`DELETE FROM food_log WHERE user = ? AND id = ?`).bind(USER, a.id).run();
      return { deleted: meta.changes };
    }
  },

  log_study: {
    description: 'Log what Blake studied: subject (e.g. Harvard, Duolingo, Nation of Startups), minutes, and notes on what was covered.',
    inputSchema: {
      type: 'object',
      properties: {
        subject: { type: 'string' }, minutes: { type: 'integer' },
        notes: { type: 'string', description: 'What was studied, e.g. "Week 6 reading: platform strategy"' },
        date: { type: 'string', description: 'YYYY-MM-DD, default today' }
      },
      required: ['subject', 'minutes']
    },
    async run(db, a) {
      const date = dateArg(a.date);
      const { meta } = await db.prepare(
        `INSERT INTO study_log (user, date, subject, minutes, notes) VALUES (?, ?, ?, ?, ?)`
      ).bind(USER, date, a.subject.trim(), Math.round(a.minutes || 0), (a.notes || '').trim()).run();
      return { logged: { id: meta.last_row_id, date, subject: a.subject, minutes: a.minutes } };
    }
  },

  delete_study: {
    description: 'Delete a study entry by id (ids come from get_day or get_study).',
    inputSchema: { type: 'object', properties: { id: { type: 'integer' } }, required: ['id'] },
    async run(db, a) {
      const { meta } = await db.prepare(`DELETE FROM study_log WHERE user = ? AND id = ?`).bind(USER, a.id).run();
      return { deleted: meta.changes };
    }
  },

  get_study: {
    description: 'Study entries for the last N days, with total minutes per subject.',
    inputSchema: { type: 'object', properties: { days: { type: 'integer', description: 'Default 14, max 365' } } },
    async run(db, a) {
      const days = Math.min(Math.max(a.days || 14, 1), 365);
      const to = today(), from = shiftDate(to, 1 - days);
      const { results } = await db.prepare(
        `SELECT id, date, subject, minutes, notes FROM study_log WHERE user = ? AND date BETWEEN ? AND ? ORDER BY date, id`
      ).bind(USER, from, to).all();
      const by_subject = {};
      for (const r of results) by_subject[r.subject] = (by_subject[r.subject] || 0) + r.minutes;
      return { from, to, total_minutes: results.reduce((t, r) => t + r.minutes, 0), by_subject, entries: results };
    }
  },

  get_workout: {
    description: "The workout for a day (default: today's — Mon/Tue/Thu/Fri advance the push/pull/legs/upper cycle; Wed/Sat/Sun return the daily PT block). day='pt' gives the daily PT block on any day. Includes each exercise's target, last session, the progression suggestion and sets already logged.",
    inputSchema: { type: 'object', properties: { day: { type: 'string', enum: Object.keys(CONFIG.workoutDays), description: 'Override which workout' }, date: { type: 'string' } } },
    async run(db, a) {
      const date = dateArg(a.date);
      const pick = a.day ? { day: a.day, why: 'requested' } : await nextWorkoutDay(db, date);
      const w = CONFIG.workoutDays[pick.day];
      const { results } = await db.prepare(
        `SELECT date, exercise, set_num, weight, reps, seconds FROM lift_sets WHERE user = ? AND workout_day = ? ORDER BY date, set_num`
      ).bind(USER, pick.day).all();
      const exercises = w.exercises.map(ex => {
        const name = (EXERCISES[ex.ex] && EXERCISES[ex.ex].name) || ex.ex;
        const mine = results.filter(r => r.exercise === name);
        const lastDate = [...new Set(mine.filter(r => r.date < date).map(r => r.date))].pop();
        const last = mine.filter(r => r.date === lastDate);
        return {
          name, group: ex.group || ex.label || '', target: ex.target, sets: ex.sets, log_as: ex.inputs,
          last: lastDate ? `${lastDate}: ${last.map(r => fmtSet(r, ex.inputs)).join(', ')}` : null,
          suggestion: ex.inputs === 'none' ? null : suggestion(ex, last),
          set_prs: ex.inputs === 'none' ? null : [...Array(ex.sets)].map((_, i) => {
            const rows = mine.filter(r => r.date < date && r.set_num === i + 1);
            const best = rows.length ? rows.reduce((b, r) => setScore(r, ex.inputs) > setScore(b, ex.inputs) ? r : b) : null;
            return `set ${i + 1}: ${best ? fmtSet(best, ex.inputs) : 'none yet'}`;
          }),
          logged_today: mine.filter(r => r.date === date).map(r => `set ${r.set_num}: ${fmtSet(r, ex.inputs)}`)
        };
      });
      return { date, weekday: longDate(date).split(',')[0], workout: w.name, day: pick.day, why: pick.why,
        note: w.daily
          ? 'Daily PT block, ~12 min, after the swim or lift (not before the swim). Essentials alone (~6 min) count on a short day. log_as says which fields log_set needs.'
          : 'Supersets: alternate A1/A2 (then B, C), rest 60-90s after each pair. Then the daily PT block. log_as says which fields log_set needs.', exercises };
    }
  },

  log_set: {
    description: 'Log one set. Fields by exercise type (see get_workout log_as): weight = weight+reps, reps = reps, time = seconds, carry = weight+seconds. Updates the PR if beaten.',
    inputSchema: {
      type: 'object',
      properties: {
        exercise: { type: 'string', description: 'Exercise name from get_workout' },
        weight: { type: 'number', description: 'lbs (per dumbbell / bell)' }, reps: { type: 'integer' }, seconds: { type: 'integer' },
        set_num: { type: 'integer', description: 'Default: next set for this exercise today. Pass an existing number to correct it.' },
        date: { type: 'string', description: 'YYYY-MM-DD, default today' }
      },
      required: ['exercise']
    },
    async run(db, a) {
      const date = dateArg(a.date);
      const ex = findExercise(a.exercise);
      const inputs = ex.cfg.inputs;
      const need = { weight: ['weight', 'reps'], reps: ['reps'], time: ['seconds'], carry: ['weight', 'seconds'] }[inputs];
      if (!need) throw new UserError(`${ex.name} has nothing to log (it's a checkbox move in the app).`);
      const missing = need.filter(k => a[k] == null);
      if (missing.length) throw new UserError(`${ex.name} needs ${need.join(' and ')}; missing ${missing.join(', ')}.`);
      let setNum = a.set_num;
      if (!setNum) {
        const r = await db.prepare(`SELECT MAX(set_num) n FROM lift_sets WHERE user = ? AND date = ? AND exercise = ?`).bind(USER, date, ex.name).first();
        setNum = (r?.n || 0) + 1;
      }
      const set = { weight: a.weight ?? null, reps: a.reps ?? null, seconds: a.seconds ?? null };
      const stmts = [
        db.prepare(
          `INSERT INTO lift_sets (user, date, workout_day, exercise, set_num, weight, reps, seconds) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(user, date, exercise, set_num) DO UPDATE SET workout_day = excluded.workout_day, weight = excluded.weight, reps = excluded.reps, seconds = excluded.seconds`
        ).bind(USER, date, ex.day, ex.name, setNum, set.weight, set.reps, set.seconds),
        db.prepare(
          `INSERT INTO lift_sessions (user, date, workout_day) VALUES (?, ?, ?)
           ON CONFLICT(user, date) DO UPDATE SET workout_day = COALESCE(excluded.workout_day, lift_sessions.workout_day)`
        ).bind(USER, date, ex.day)
      ].filter((_, i) => i === 0 || !isDaily(ex.day));
      // PR: same rules as the app's checkPR()
      const prType = inputs === 'reps' ? 'reps' : inputs === 'time' ? 'time' : 'weight';
      let newWt = 0, newRp = null;
      if (inputs === 'weight') { newWt = set.weight || 0; newRp = set.reps; }
      else if (inputs === 'carry') { newWt = set.weight || 0; newRp = set.seconds; }
      else if (inputs === 'reps') { newRp = set.reps || 0; }
      else { newWt = set.seconds || 0; }
      const cur = await db.prepare(`SELECT weight, reps FROM prs WHERE user = ? AND exercise = ?`).bind(USER, ex.name).first();
      const hasValue = prType === 'reps' ? newRp > 0 : newWt > 0;
      const isPR = hasValue && (!cur
        || (prType === 'weight' && (newWt > cur.weight || (newWt === cur.weight && (newRp || 0) > (cur.reps || 0))))
        || (prType === 'reps' && newRp > (cur.reps || 0))
        || (prType === 'time' && newWt > (cur.weight || 0)));
      if (isPR) {
        stmts.push(db.prepare(`INSERT OR REPLACE INTO prs (user, exercise, weight, reps, date) VALUES (?, ?, ?, ?, ?)`).bind(USER, ex.name, newWt, newRp, date));
        stmts.push(db.prepare(`INSERT INTO pr_history (user, exercise, weight, reps, date) VALUES (?, ?, ?, ?, ?)`).bind(USER, ex.name, newWt, newRp, date));
      }
      await db.batch(stmts);
      return { logged: `${ex.name} set ${setNum}: ${fmtSet(set, inputs)}`, date, new_pr: isPR ? (cur ? 'yes, beat the old PR' : 'first record for this exercise') : false };
    }
  },

  delete_set: {
    description: 'Remove a logged set.',
    inputSchema: { type: 'object', properties: { exercise: { type: 'string' }, set_num: { type: 'integer' }, date: { type: 'string' } }, required: ['exercise', 'set_num'] },
    async run(db, a) {
      const ex = findExercise(a.exercise);
      const { meta } = await db.prepare(`DELETE FROM lift_sets WHERE user = ? AND date = ? AND exercise = ? AND set_num = ?`)
        .bind(USER, dateArg(a.date), ex.name, a.set_num).run();
      return { deleted: meta.changes };
    }
  },

  get_exercise_guide: {
    description: 'How to do an exercise: steps, cues and the low-back note, plus PR and recent history.',
    inputSchema: { type: 'object', properties: { exercise: { type: 'string' } }, required: ['exercise'] },
    async run(db, a) {
      const ex = findExercise(a.exercise);
      const g = EXERCISES[ex.id] || {};
      const [pr, recent] = await Promise.all([
        db.prepare(`SELECT weight, reps, date FROM prs WHERE user = ? AND exercise = ?`).bind(USER, ex.name).first(),
        db.prepare(`SELECT date, set_num, weight, reps, seconds FROM lift_sets WHERE user = ? AND exercise = ? ORDER BY date DESC, set_num LIMIT 20`).bind(USER, ex.name).all()
      ]);
      return { name: ex.name, target: ex.cfg.target, steps: g.steps, cues: g.cues, back: g.back, photos: g.img ? `https://blake-os.pages.dev/img/exercises/${ex.id}-0.jpg` : null,
        pr, recent: recent.results.map(r => `${r.date} set ${r.set_num}: ${fmtSet(r, ex.cfg.inputs)}`) };
    }
  },

  log_back: {
    description: `Log the day's back flare entry (L5-S1, post-op nerve remodeling). One entry per day; saving again replaces it.
The key question is whether numbness MOVED around (known, expected) or stayed FIXED in one spot, and how fast it cleared with movement.
Red flags (tell Blake to call his doctor): numbness fixed in one spot across days; real strength loss (foot catching, leg giving out); clearing time stretching from seconds to many minutes; bowel/bladder change or profound saddle numbness. Everything else is the known pattern: shifting surface static, position-triggered, worse after travel and long sitting.`,
    inputSchema: {
      type: 'object',
      properties: {
        severity: { type: 'integer', minimum: 0, maximum: 4, description: '0 Quiet, 1 Static, 2 Noticeable, 3 Loud, 4 Rough' },
        pattern: { type: 'string', enum: ['moving', 'fixed'] },
        clearing: { type: 'string', enum: ['fast', 'slow', 'stuck'], description: 'fast = under a minute, slow = minutes, stuck = did not clear' },
        regions: { type: 'array', items: { type: 'string' }, description: `Usual: ${BACK_REGIONS.join(', ')}` },
        triggers: { type: 'array', items: { type: 'string' }, description: `Usual: ${BACK_TRIGGERS.join(', ')}` },
        did: { type: 'array', items: { type: 'string' }, description: `What he did that day. Usual: ${BACK_DID.join(', ')}` },
        note: { type: 'string', description: 'One line of context in Blake\'s words' },
        date: { type: 'string', description: 'YYYY-MM-DD, default today' }
      },
      required: ['severity']
    },
    async run(db, a) {
      const date = dateArg(a.date);
      await saveBack(db, USER, { ...a, date });
      return { saved: backBrief({ ...a, date }), last_30_days: await backStats(db, USER, date) };
    }
  },

  get_back_log: {
    description: 'Back flare entries for the last N days plus the trend: share of moving vs fixed days, days since a fixed day, days it did not clear, 7-day average vs the week before.',
    inputSchema: { type: 'object', properties: { days: { type: 'integer', description: 'Default 30, max 365' } } },
    async run(db, a) {
      const days = Math.min(Math.max(a.days || 30, 1), 365);
      const to = today(), from = shiftDate(to, 1 - days);
      const { results } = await db.prepare(`SELECT * FROM back_log WHERE user = ? AND date BETWEEN ? AND ? ORDER BY date DESC`).bind(USER, from, to).all();
      return { trend_30_days: await backStats(db, USER, to), entries: results.map(r => backBrief(backRow(r))) };
    }
  },

  save_work_summary: {
    description: `Save the summary of what Blake worked on for a day (replaces that day's summary). Write it for Blake himself: 3-8 short bullets in plain words, grouped by project or customer, naming the meetings he was in, decisions made, and what he shipped or sent. Leave out email newsletters, notifications and anything he only received but did not act on. Use source "auto" when you generated it from calendar/email, "manual" when Blake dictated it.`,
    inputSchema: { type: 'object', properties: { summary: { type: 'string' }, source: { type: 'string', enum: ['auto', 'manual'] }, date: { type: 'string', description: 'YYYY-MM-DD, default today' } }, required: ['summary'] },
    async run(db, a) {
      const date = dateArg(a.date);
      const prev = await db.prepare(`SELECT source FROM work_log WHERE user = ? AND date = ?`).bind(USER, date).first();
      if (prev && prev.source === 'manual' && a.source === 'auto') throw new UserError(`Blake already edited ${date}'s summary by hand; not overwriting it.`);
      await db.prepare(
        `INSERT INTO work_log (user, date, summary, source, updated_at) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user, date) DO UPDATE SET summary = excluded.summary, source = excluded.source, updated_at = excluded.updated_at`
      ).bind(USER, date, a.summary.trim(), a.source === 'auto' ? 'auto' : 'manual', new Date().toISOString()).run();
      return { saved: date };
    }
  },

  get_work_summaries: {
    description: 'Work summaries for the last N days, newest first.',
    inputSchema: { type: 'object', properties: { days: { type: 'integer', description: 'Default 7, max 90' } } },
    async run(db, a) {
      const days = Math.min(Math.max(a.days || 7, 1), 90);
      const to = today(), from = shiftDate(to, 1 - days);
      const { results } = await db.prepare(`SELECT date, summary, source FROM work_log WHERE user = ? AND date BETWEEN ? AND ? ORDER BY date DESC`).bind(USER, from, to).all();
      return { entries: results };
    }
  },

  log_prayer: {
    description: 'Record what Blake prayed for today (a list of people or things) and check off Prayer. Use his own short wording for each item; get_journal kind=prayer shows the names he usually uses.',
    inputSchema: { type: 'object', properties: { items: { type: 'array', items: { type: 'string' } }, date: { type: 'string' } }, required: ['items'] },
    async run(db, a) {
      const date = dateArg(a.date);
      await journalAdd(db, date, 'prayer', 'Prayer', { items: a.items });
      await checkByName(db, date, 'Prayer');
      return { logged: a.items, checked: 'Prayer' };
    }
  },

  log_scripture: {
    description: 'Record scripture study: one or more passages (ref like "Alma 33" or "Alma 33:1-20") with what stood out, and check off Scriptures. If Blake doesn\'t say where he read, call get_scripture_position first: he usually reads the next chapter.',
    inputSchema: { type: 'object', properties: { passages: { type: 'array', items: { type: 'object', properties: { ref: { type: 'string' }, learn: { type: 'string' } }, required: ['ref'] } }, date: { type: 'string' } }, required: ['passages'] },
    async run(db, a) {
      const date = dateArg(a.date);
      await journalAdd(db, date, 'scripture', 'Scriptures', { passages: a.passages.map(p => ({ ref: p.ref, learn: p.learn || '' })) });
      await checkByName(db, date, 'Scriptures');
      const last = a.passages[a.passages.length - 1].ref;
      return { logged: a.passages, next_time: nextRef(last), book_of_mormon_progress: bomAt(last) ? `chapter ${bomAt(last)} of ${BOM_TOTAL}` : null };
    }
  },

  get_scripture_position: {
    description: 'Where Blake is in his scripture reading: the last passage he logged and the suggested next one.',
    inputSchema: { type: 'object', properties: {} },
    async run(db) {
      const { results } = await db.prepare(`SELECT date, data FROM journal WHERE user = ? AND kind = 'scripture' ORDER BY date DESC, id DESC LIMIT 20`).bind(USER).all();
      for (const r of results) {
        const ps = (JSON.parse(r.data).passages || []).filter(p => parseRef(p.ref));
        if (ps.length) { const last = ps[ps.length - 1].ref; return { last, on: r.date, next: nextRef(last), book_of_mormon_progress: bomAt(last) ? `chapter ${bomAt(last)} of ${BOM_TOTAL}` : null }; }
      }
      return { last: null, next: null };
    }
  },

  log_ministering: {
    description: 'Record ministering (a monthly goal): who Blake ministered to, how (Visit, Text, Call, At church, Card or treat) and notes. Checks off this month\'s Ministering.',
    inputSchema: { type: 'object', properties: { people: { type: 'array', items: { type: 'string' } }, how: { type: 'array', items: { type: 'string' } }, note: { type: 'string' }, date: { type: 'string' } }, required: ['people'] },
    async run(db, a) {
      const date = dateArg(a.date);
      await journalAdd(db, date, 'ministering', 'Ministering', { items: a.people, how: a.how || [], note: a.note || '' });
      await checkByName(db, date, 'Ministering');
      return { logged: a.people, checked: 'Ministering (this month)' };
    }
  },

  log_reflection: {
    description: 'Save written answers for a checklist task that asks questions (Journaling / reflection, Plan day · Calendar · Top 3, Reflection + tomorrow prep, Drive to pool podcast) and check it off.',
    inputSchema: { type: 'object', properties: { task: { type: 'string', description: 'Task name or a distinctive part of it' }, answers: { type: 'array', items: { type: 'object', properties: { q: { type: 'string' }, a: { type: 'string' } }, required: ['a'] } }, date: { type: 'string' } }, required: ['task', 'answers'] },
    async run(db, a) {
      const date = dateArg(a.date);
      const t = CHECKLIST.find(x => x.task.toLowerCase().includes(a.task.toLowerCase()));
      if (!t) throw new UserError(`No task matches "${a.task}".`);
      await journalAdd(db, date, 'prompt', t.task, { answers: a.answers.map(x => ({ q: x.q || '', a: x.a })) });
      await checkByName(db, date, t.task);
      return { saved: t.task };
    }
  },

  get_journal: {
    description: 'Blake\'s spiritual journal for the last N days: prayer lists, scripture passages and insights, fasts, ministering and reflections. Also returns how often each prayer item and ministering name has come up.',
    inputSchema: { type: 'object', properties: { days: { type: 'integer', description: 'Default 14, max 730' }, kind: { type: 'string', enum: ['prayer', 'scripture', 'ministering', 'prompt', 'fast'] } } },
    async run(db, a) {
      const days = Math.min(Math.max(a.days || 14, 1), 730);
      const from = shiftDate(today(), 1 - days);
      const rows = a.kind === 'fast' ? [] : (await db.prepare(`SELECT date, kind, task, data FROM journal WHERE user = ? AND date >= ? AND kind != 'skip' ${a.kind ? 'AND kind = ?' : ''} ORDER BY date DESC, id DESC`).bind(...[USER, from, a.kind].filter(Boolean)).all()).results.map(r => ({ date: r.date, kind: r.kind, task: r.task, ...JSON.parse(r.data) }));
      const fasts = !a.kind || a.kind === 'fast' ? (await db.prepare(`SELECT started_at, ended_at, intents, note FROM fasts WHERE user = ? AND started_at >= ? ORDER BY started_at DESC`).bind(USER, from).all()).results.map(f => ({ ...f, intents: JSON.parse(f.intents) })) : [];
      const freq = kind => { const c = {}; rows.filter(r => r.kind === kind).forEach(r => (r.items || []).forEach(n => { c[n] = (c[n] || 0) + 1; })); return c; };
      return { entries: rows, fasts, prayer_counts: freq('prayer'), ministering_counts: freq('ministering') };
    }
  },

  start_fast: {
    description: 'Start a fast now, with what Blake is fasting for.',
    inputSchema: { type: 'object', properties: { intents: { type: 'array', items: { type: 'string' } } }, required: ['intents'] },
    async run(db, a) {
      const open = await db.prepare(`SELECT started_at FROM fasts WHERE user = ? AND ended_at IS NULL`).bind(USER).first();
      if (open) throw new UserError(`A fast is already running since ${open.started_at}. End it first.`);
      await db.prepare(`INSERT INTO fasts (user, started_at, intents) VALUES (?, ?, ?)`).bind(USER, new Date().toISOString(), JSON.stringify(a.intents)).run();
      return { started: true, for: a.intents };
    }
  },

  end_fast: {
    description: 'End the running fast, with an optional note on how it went.',
    inputSchema: { type: 'object', properties: { note: { type: 'string' } } },
    async run(db, a) {
      const open = await db.prepare(`SELECT id, started_at, intents FROM fasts WHERE user = ? AND ended_at IS NULL`).bind(USER).first();
      if (!open) throw new UserError('No fast is running.');
      const end = new Date();
      await db.prepare(`UPDATE fasts SET ended_at = ?, note = ? WHERE id = ?`).bind(end.toISOString(), a.note || '', open.id).run();
      const m = Math.round((end - new Date(open.started_at)) / 60000);
      return { ended: true, duration: `${Math.floor(m / 60)}h ${m % 60}m`, for: JSON.parse(open.intents) };
    }
  },

  get_quorum: {
    description: 'Deacons quorum overview: roster with roles, the next Sunday plan and Wednesday activity, open presidency action items, and how many times each deacon has prayed, taught, conducted and attended (use it to rotate assignments fairly).',
    inputSchema: { type: 'object', properties: {} },
    async run(db) {
      const t = today();
      const [roster, events] = await Promise.all([
        db.prepare(`SELECT name, role FROM quorum_roster WHERE user = ? AND active = 1 ORDER BY name`).bind(USER).all(),
        db.prepare(`SELECT date, kind, data FROM quorum_events WHERE user = ? ORDER BY date DESC`).bind(USER).all()
      ]);
      const evs = events.results.map(e => ({ ...e, data: JSON.parse(e.data) }));
      const tally = {};
      roster.results.forEach(r => { tally[r.name] = { prayers: 0, lessons: 0, conducting: 0, attended: 0 }; });
      const past = evs.filter(e => e.kind === 'sunday' && e.date <= t);
      past.forEach(e => {
        const d = e.data;
        if (tally[d.opening]) tally[d.opening].prayers++; if (tally[d.closing]) tally[d.closing].prayers++;
        if (tally[d.lesson_by]) tally[d.lesson_by].lessons++; if (tally[d.conducting]) tally[d.conducting].conducting++;
        (d.attendance || []).forEach(n => { if (tally[n]) tally[n].attended++; });
      });
      const nextOf = want => { let d = t; while (new Date(d + 'T12:00:00Z').getUTCDay() !== want) d = shiftDate(d, 1); return d; };
      const sun = nextOf(0), wed = nextOf(3);
      return {
        roster: roster.results, sundays_recorded: past.filter(e => e.data.recorded).length, tally,
        next_sunday: { date: sun, ...((evs.find(e => e.kind === 'sunday' && e.date === sun) || {}).data || {}) },
        next_activity: { date: wed, ...((evs.find(e => e.kind === 'activity' && e.date === wed) || {}).data || {}) },
        last_presidency_meeting: (evs.find(e => e.kind === 'presidency') || {}).date || null,
        open_action_items: evs.filter(e => e.kind === 'presidency').flatMap(e => (e.data.actions || []).filter(x => !x.done).map(x => ({ ...x, from: e.date })))
      };
    }
  },

  add_deacon: {
    description: 'Add a deacon to the quorum roster (first name), or update his role.',
    inputSchema: { type: 'object', properties: { name: { type: 'string' }, role: { type: 'string', enum: ['president', '1st counselor', '2nd counselor', 'secretary', 'member'] } }, required: ['name'] },
    async run(db, a) {
      const ex = await db.prepare(`SELECT id FROM quorum_roster WHERE user = ? AND name = ? AND active = 1`).bind(USER, a.name).first();
      if (ex) await db.prepare(`UPDATE quorum_roster SET role = ? WHERE id = ?`).bind(a.role || 'member', ex.id).run();
      else await db.prepare(`INSERT INTO quorum_roster (user, name, role) VALUES (?, ?, ?)`).bind(USER, a.name, a.role || 'member').run();
      return { saved: a.name, role: a.role || 'member' };
    }
  },

  save_quorum_sunday: {
    description: 'Plan or record a Sunday deacons quorum meeting: who conducts, opening/closing prayer, who teaches and the topic, and (when recording) who attended. Names should match the roster. Set recorded=true once the meeting happened; that also checks off the meeting task for that day.',
    inputSchema: { type: 'object', properties: { date: { type: 'string', description: 'The Sunday, YYYY-MM-DD; default the next Sunday' }, conducting: { type: 'string' }, opening: { type: 'string' }, lesson_by: { type: 'string' }, topic: { type: 'string' }, closing: { type: 'string' }, attendance: { type: 'array', items: { type: 'string' } }, notes: { type: 'string' }, recorded: { type: 'boolean' } } },
    async run(db, a) {
      let date = a.date ? dateArg(a.date) : today();
      if (!a.date) while (new Date(date + 'T12:00:00Z').getUTCDay() !== 0) date = shiftDate(date, 1);
      const prev = await quorumEvent(db, date, 'sunday');
      const data = { ...prev };
      for (const k of ['conducting', 'opening', 'lesson_by', 'topic', 'closing', 'attendance', 'notes', 'recorded']) if (a[k] !== undefined) data[k] = a[k];
      await quorumSave(db, date, 'sunday', data);
      if (data.recorded) await checkByName(db, date, 'Deacons quorum meeting');
      return { saved: date, ...data };
    }
  },

  save_activity: {
    description: 'Plan or record a Wednesday youth activity: what it is, which deacons are in charge, what to bring or set up, and how it went.',
    inputSchema: { type: 'object', properties: { date: { type: 'string', description: 'Default the next Wednesday' }, title: { type: 'string' }, leads: { type: 'array', items: { type: 'string' } }, needs: { type: 'string' }, notes: { type: 'string' } } },
    async run(db, a) {
      let date = a.date ? dateArg(a.date) : today();
      if (!a.date) while (new Date(date + 'T12:00:00Z').getUTCDay() !== 3) date = shiftDate(date, 1);
      const data = { ...(await quorumEvent(db, date, 'activity')) };
      for (const k of ['title', 'leads', 'needs', 'notes']) if (a[k] !== undefined) data[k] = a[k];
      await quorumSave(db, date, 'activity', data);
      return { saved: date, ...data };
    }
  },

  save_presidency_meeting: {
    description: 'Record the monthly deacons quorum presidency meeting: who attended, agenda/notes, and action items (each with an owner). Also marks earlier action items done when listed in done_items. Checks off this month\'s presidency meeting.',
    inputSchema: { type: 'object', properties: { date: { type: 'string' }, attendees: { type: 'array', items: { type: 'string' } }, notes: { type: 'string' }, actions: { type: 'array', items: { type: 'object', properties: { text: { type: 'string' }, owner: { type: 'string' } }, required: ['text'] } }, done_items: { type: 'array', items: { type: 'string' }, description: 'Text of earlier action items that are now done' } } },
    async run(db, a) {
      const date = dateArg(a.date);
      if (a.done_items && a.done_items.length) {
        const { results } = await db.prepare(`SELECT date, data FROM quorum_events WHERE user = ? AND kind = 'presidency'`).bind(USER).all();
        for (const r of results) {
          const d = JSON.parse(r.data); let changed = false;
          (d.actions || []).forEach(x => { if (!x.done && a.done_items.some(t => x.text.toLowerCase().includes(t.toLowerCase()))) { x.done = true; changed = true; } });
          if (changed) await quorumSave(db, r.date, 'presidency', d);
        }
      }
      const data = { ...(await quorumEvent(db, date, 'presidency')) };
      if (a.attendees) data.attendees = a.attendees;
      if (a.notes !== undefined) data.notes = a.notes;
      if (a.actions) data.actions = (data.actions || []).concat(a.actions.map(x => ({ text: x.text, owner: x.owner || '', done: false })));
      await quorumSave(db, date, 'presidency', data);
      await checkByName(db, date, 'Deacons presidency meeting');
      return { saved: date, ...data };
    }
  },

  log_weight: {
    description: 'Log body weight in lbs.',
    inputSchema: { type: 'object', properties: { lbs: { type: 'number' }, date: { type: 'string' } }, required: ['lbs'] },
    async run(db, a) {
      const date = dateArg(a.date);
      await db.prepare(`INSERT OR REPLACE INTO weight_log (user, date, value) VALUES (?, ?, ?)`).bind(USER, date, a.lbs).run();
      const phase = await weightPhase(db, USER, CONFIG);
      return { logged: { date, lbs: a.lbs }, ...phase, to_go: Math.round(Math.abs(a.lbs - phase.target) * 10) / 10 };
    }
  },

  get_goals: {
    description: 'Blake\'s goals for a year with progress: value vs target, where he should be by today (expected) and on track / behind. Goals with a source count themselves from the app; the rest are logged with log_goal.',
    inputSchema: { type: 'object', properties: { year: { type: 'integer', description: 'Default: this year if it has goals, else the next year that does' } } },
    async run(db, a) {
      const years = await goalYears(db, USER), now = Number(today().slice(0, 4));
      const year = a.year || (years.includes(now) ? now : years.find(y => y > now) || now);
      const p = await goalProgress(db, USER, CONFIG, year, today());
      return { year, years, share_of_year: p.share, goals: p.goals.map(g => ({ id: g.id, category: g.cat, name: g.name, kind: g.kind, unit: g.unit, value: g.value, target: g.target, expected_by_today: g.expected, status: g.status, done: g.done, counts_itself: !!g.source, recent: g.recent })) };
    }
  },

  log_goal: {
    description: 'Log progress on a goal Blake tracks by hand (call get_goals first for ids). count goals add value (default 1: a book read, a basketball game, miles for run/walk); done goals are marked done; latest goals record the current number (savings, ARR); best goals record an attempt (plank or bar hang seconds, mile time in seconds).',
    inputSchema: { type: 'object', properties: { goal_id: { type: 'string' }, value: { type: 'number' }, note: { type: 'string' }, date: { type: 'string' } }, required: ['goal_id'] },
    async run(db, a) {
      const date = dateArg(a.date);
      const r = await logGoal(db, USER, { goal_id: a.goal_id, date, value: a.value, note: a.note });
      if (r.error) throw new UserError(r.error);
      const p = await goalProgress(db, USER, CONFIG, Number(date.slice(0, 4)), today());
      const g = p.goals.find(x => x.id === a.goal_id);
      return { logged: { goal: a.goal_id, date, value: a.value ?? 1 }, progress: g ? { value: g.value, target: g.target, status: g.status, done: g.done } : 'that date is outside the goal year' };
    }
  },

  check_task: {
    description: `Check off (or un-check) a daily checklist task. Tasks: ${CHECKLIST.map(t => t.task).join('; ')}.`,
    inputSchema: { type: 'object', properties: { task: { type: 'string', description: 'Task name or a distinctive part of it' }, done: { type: 'boolean', description: 'Default true' }, date: { type: 'string' } }, required: ['task'] },
    async run(db, a) {
      const date = dateArg(a.date);
      const s = a.task.toLowerCase();
      let hits = CHECKLIST.map((t, i) => ({ ...t, i })).filter(t => t.task.toLowerCase().includes(s));
      if (hits.length > 1) { const starts = hits.filter(t => t.task.toLowerCase().startsWith(s)); if (starts.length) hits = starts; }
      if (hits.length !== 1) throw new UserError(hits.length ? `"${a.task}" matches several tasks: ${hits.map(h => h.task).join('; ')}` : `No task matches "${a.task}".`);
      const done = a.done === false ? 0 : 1;
      await db.prepare(
        `INSERT INTO checklist (user, date, task_index, done) VALUES (?, ?, ?, ?) ON CONFLICT(user, date, task_index) DO UPDATE SET done = excluded.done`
      ).bind(USER, date, hits[0].i, done).run();
      return { [done ? 'checked' : 'unchecked']: `${hits[0].block}: ${hits[0].task}`, date };
    }
  }
};

// ── JSON-RPC ──
async function handle(msg, db) {
  const { id, method, params = {} } = msg;
  switch (method) {
    case 'initialize': {
      const v = PROTOCOL_VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : PROTOCOL_VERSIONS[0];
      return { protocolVersion: v, capabilities: { tools: {} }, serverInfo: { name: 'life-os', version: '1.0.0' }, instructions: INSTRUCTIONS };
    }
    case 'ping':
      return {};
    case 'tools/list':
      return { tools: Object.entries(TOOLS).map(([name, t]) => ({ name, description: t.description, inputSchema: t.inputSchema })) };
    case 'tools/call': {
      const tool = TOOLS[params.name];
      if (!tool) throw Object.assign(new Error(`Unknown tool: ${params.name}`), { code: -32602 });
      try {
        const out = await tool.run(db, params.arguments || {});
        return { content: [{ type: 'text', text: JSON.stringify({ today: longDate(today()), ...out }) }] };
      } catch (err) {
        if (err instanceof UserError) return { content: [{ type: 'text', text: err.message }], isError: true };
        throw err;
      }
    }
    default:
      throw Object.assign(new Error(`Method not found: ${method}`), { code: -32601 });
  }
}

async function tokenOk(given, expected) {
  if (!expected || !given) return false;
  const a = new TextEncoder().encode(given), b = new TextEncoder().encode(expected);
  return a.length === b.length && crypto.subtle.timingSafeEqual(a, b);
}

export async function onRequest(context) {
  if (!(await tokenOk(context.params.token, context.env.MCP_TOKEN))) return new Response('Not found', { status: 404 });
  if (context.request.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: { Allow: 'POST' } });

  let body;
  try { body = await context.request.json(); }
  catch { return Response.json({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, { status: 400 }); }

  const db = context.env.DB;
  const run = async msg => {
    if (msg.id === undefined) return null; // notification: nothing to send back
    try { return { jsonrpc: '2.0', id: msg.id, result: await handle(msg, db) }; }
    catch (err) { return { jsonrpc: '2.0', id: msg.id, error: { code: err.code || -32603, message: err.message } }; }
  };
  if (Array.isArray(body)) {
    const out = (await Promise.all(body.map(run))).filter(Boolean);
    return out.length ? Response.json(out) : new Response(null, { status: 202 });
  }
  const out = await run(body);
  return out ? Response.json(out) : new Response(null, { status: 202 });
}
