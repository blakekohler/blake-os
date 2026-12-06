// Claude connector (MCP, Streamable HTTP, stateless JSON). Add https://blake-os.pages.dev/mcp/<MCP_TOKEN>
// as a custom connector in Claude. The site has no login, so the secret path is the only gate.
import '../../public/config.js';
import '../../public/exercises.js';
import { backRow, saveBack, backBrief, backStats, BACK_REGIONS, BACK_TRIGGERS, BACK_DID } from '../../lib/back.js';

const CONFIG = globalThis.CONFIG;
const EXERCISES = globalThis.EXERCISES;
const USER = 'blake';
const TZ = 'America/Denver';
const PROTOCOL_VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];

const INSTRUCTIONS = `Blake's Life OS: daily checklist, workouts (sets, PRs, progression), food (calories/macros), study log, back flare log, daily work summary and weight.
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
const CHECKLIST = CONFIG.checklist.flatMap(block => block.tasks.map(task => ({ block: block.name, task })));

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
        checklist: { done: done.size, total: CHECKLIST.length, remaining: CHECKLIST.filter((_, i) => !done.has(i)).map(t => `${t.block}: ${t.task}`) },
        food: { ...totals, targets: CONFIG.nutrition, meals: meals.results },
        workout: session ? { day: CONFIG.workoutDays[session.workout_day]?.name || session.workout_day, sets: byEx } : null,
        study: { total_minutes: study.results.reduce((t, s) => t + s.minutes, 0), entries: study.results },
        weight: weight ? { lbs: weight.value, on: weight.date, goal: CONFIG.weight.goal } : null,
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

  log_weight: {
    description: 'Log body weight in lbs.',
    inputSchema: { type: 'object', properties: { lbs: { type: 'number' }, date: { type: 'string' } }, required: ['lbs'] },
    async run(db, a) {
      const date = dateArg(a.date);
      await db.prepare(`INSERT OR REPLACE INTO weight_log (user, date, value) VALUES (?, ?, ?)`).bind(USER, date, a.lbs).run();
      return { logged: { date, lbs: a.lbs }, goal: CONFIG.weight.goal, to_go: Math.round((a.lbs - CONFIG.weight.goal) * 10) / 10 };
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
