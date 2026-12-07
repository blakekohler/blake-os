// Life OS v4: the Now screen (next task by time of day), reflection sheets, Start timers, fasting,
// streaks, achievements, journal and the deacons quorum. Loaded after index.html's main script and uses its
// globals: api, ls, TODAY, DAYS, MONTHS, CONFIG, NUT, goPage, showWorkout, startWorkoutMode, todayWorkoutDay,
// PILL_KEYS, liftSets, liftSessions, calcStreakWeekdays, isLiftDow, prCache, studyRows, loadStudy, backEntries,
// swimSessions, updateProgress, showToast.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const META = CONFIG.taskMeta || {};
  const TASKS = [];
  CONFIG.checklist.forEach(b => b.tasks.forEach(t => TASKS.push({ t, i: TASKS.length, b, m: META[t] || {} })));
  const byName = n => TASKS.find(t => t.t === n);

  // ── dates and times ──
  const hm = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const clock = m => { const h = Math.floor(m / 60) % 24; return `${(h + 11) % 12 + 1}:${String(m % 60).padStart(2, '0')}${h < 12 ? ' AM' : ' PM'}`; };
  const iso = t => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
  const addDays = (d, n) => { const t = new Date(d + 'T12:00:00'); t.setDate(t.getDate() + n); return iso(t); };
  const dow = d => new Date(d + 'T12:00:00').getDay();
  const nice = d => { const t = new Date(d + 'T12:00:00'); return `${DAYS[t.getDay()].slice(0, 3)}, ${MONTHS[t.getMonth()]} ${t.getDate()}`; };
  const MONTH = TODAY.slice(0, 7);
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const nextDow = (want, from = TODAY) => { let d = from; while (dow(d) !== want) d = addDays(d, 1); return d; };

  // ── tasks ──
  function taskAt(task, date = TODAY) {
    const a = task.m.at;
    if (!a) return null;
    if (typeof a === 'string') return hm(a);
    const r = a.find(x => !x.until || date <= x.until);
    return r ? hm(r.at) : null;
  }
  const startOf = task => taskAt(task) ?? hm(task.b.start);
  const applies = (task, date) => !task.m.monthly && !task.m.weekly && (!task.m.days || task.m.days.includes(dow(date)));
  const blockOf = task => (task.m.with && CONFIG.checklist.find(b => b.id === task.m.with)) || task.b;
  // "Lift ~30 min (Mon · Tue · Thu · Fri)" → "Lift ~30 min"
  const short = n => n.split(/ (?:·|—|\()/)[0].trim();

  const S = { hist: {}, journal: [], skipMap: {}, later: [], fast: null, fasts: [], ach: null, quorum: { roster: [], events: [] }, food: [], weights: {}, goals: null, quote: null, quoteSkip: 0, you: 'streaks', jf: 'all', pending: null, force: -1 };
  const done = (i, d = TODAY) => !!(S.hist[d] && S.hist[d][i]);
  const skipped = (i, d) => !!(S.skipMap[d] && S.skipMap[d].has(i));
  const monthDone = (i, month = MONTH) => Object.keys(S.hist).some(d => d.startsWith(month) && S.hist[d][i]);
  // Weeks run Sunday to Saturday (planning happens on Sunday)
  const weekOf = d => addDays(d, -dow(d));
  const weekDone = (i, week = weekOf(TODAY)) => Object.keys(S.hist).some(d => d >= week && d <= addDays(week, 6) && S.hist[d][i]);
  const isOpen = t => !done(t.i) && !skipped(t.i, TODAY);

  // ── streaks: count only days a task applies; skipped days and today-not-yet-done don't break a run ──
  let streakCache = null;
  function taskStreak(t) {
    streakCache = streakCache || {};
    if (streakCache[t.i]) return streakCache[t.i];
    let run = 0, best = 0;
    if (t.m.weekly) {
      const dates = Object.keys(S.hist).sort();
      for (let w = weekOf(dates[0] || TODAY); w <= weekOf(TODAY); w = addDays(w, 7)) {
        if (weekDone(t.i, w)) { run++; best = Math.max(best, run); } else if (w !== weekOf(TODAY)) run = 0;
      }
    } else if (t.m.monthly) {
      const months = [...new Set(Object.keys(S.hist).map(d => d.slice(0, 7)))].sort();
      let m = months[0];
      while (m && m <= MONTH) {
        if (monthDone(t.i, m)) { run++; best = Math.max(best, run); } else if (m !== MONTH) run = 0;
        const [y, mo] = m.split('-').map(Number);
        m = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, '0')}`;
      }
    } else {
      const dates = Object.keys(S.hist).sort();
      for (let d = dates[0] || TODAY; d <= TODAY; d = addDays(d, 1)) {
        if (!applies(t, d)) continue;
        if (done(t.i, d)) { run++; best = Math.max(best, run); } else if (!skipped(t.i, d) && d !== TODAY) run = 0;
      }
    }
    return (streakCache[t.i] = { cur: run, best });
  }
  // A run of consecutive days ending today (or yesterday when today isn't in yet)
  function dayRun(has) {
    let d = has(TODAY) ? TODAY : addDays(TODAY, -1), n = 0;
    while (has(d) && n < 400) { n++; d = addDays(d, -1); }
    return n;
  }
  function bestRun(dates) {
    const s = [...new Set(dates)].sort();
    let best = 0, run = 0, prev = null;
    s.forEach(d => { run = prev && addDays(prev, 1) === d ? run + 1 : 1; best = Math.max(best, run); prev = d; });
    return best;
  }
  function habits() {
    const proteinDays = Object.entries(S.food.reduce((a, r) => { a[r.date] = (a[r.date] || 0) + r.protein; return a; }, {})).filter(([, p]) => p >= NUT.protein).map(([d]) => d);
    const calDays = Object.entries(S.food.reduce((a, r) => { a[r.date] = (a[r.date] || 0) + r.calories; return a; }, {})).filter(([, c]) => c > 0 && c <= NUT.calories).map(([d]) => d);
    const studyDays = (typeof studyRows !== 'undefined' ? studyRows : []).map(r => r.date);
    const backDays = typeof backEntries !== 'undefined' ? [...backEntries.keys()] : [];
    const lift = typeof liftSessions !== 'undefined' ? liftSessions : new Set();
    const liftCur = typeof calcStreakWeekdays === 'function' ? calcStreakWeekdays(lift, d => !isLiftDow(d)) : 0;
    const has = arr => { const set = new Set(arr); return d => set.has(d); };
    return [
      { key: 'lift', n: 'Lift', cur: liftCur, best: Math.max(liftCur, ls.get('bestLiftStreak', 0)), c: 'var(--orange)', note: 'lift days only' },
      { key: 'protein', n: 'Protein ' + NUT.protein + 'g', cur: dayRun(has(proteinDays)), best: bestRun(proteinDays), c: 'var(--volt)' },
      { key: 'study', n: 'Study', cur: dayRun(has(studyDays)), best: bestRun(studyDays), c: 'var(--cyan)' },
      { key: 'back', n: 'Back log', cur: dayRun(has(backDays)), best: bestRun(backDays), c: 'var(--white)' },
      { key: 'cal', n: 'Under ' + NUT.calories.toLocaleString() + ' cal', cur: dayRun(has(calDays)), best: bestRun(calDays) }
    ];
  }

  // ── load ──
  async function load() {
    const [hist, journal, fasts, ach, quorum, food, weights, goals, quote] = await Promise.all([
      api.get('/api/checklist'), api.get('/api/journal?from=' + addDays(TODAY, -730)), api.get('/api/fasts'),
      api.get('/api/achievements'), api.get('/api/quorum?from=' + addDays(TODAY, -730)),
      api.get(`/api/food?from=${addDays(TODAY, -180)}&to=${TODAY}`), api.get('/api/weight'),
      api.get('/api/goals').catch(() => null), api.get(`/api/quote?date=${TODAY}&skip=${S.quoteSkip}`).catch(() => null)
    ]);
    S.goals = goals;
    S.quote = quote && quote.quote;
    S.hist = hist || {};
    S.journal = journal || [];
    S.skipMap = {};
    S.journal.filter(j => j.kind === 'skip').forEach(j => { const t = byName(j.task); if (t) (S.skipMap[j.date] = S.skipMap[j.date] || new Set()).add(t.i); });
    S.fast = fasts.active; S.fasts = fasts.recent || [];
    S.ach = ach || {};
    S.quorum = quorum || { roster: [], events: [] };
    S.food = food || []; S.weights = weights || {};
    try { S.later = JSON.parse(sessionStorage.getItem('nw_later_' + TODAY) || '[]'); S.force = Number(sessionStorage.getItem('nw_force_' + TODAY) ?? -1); } catch (e) { S.later = []; }
    streakCache = null;
  }

  // ── checklist writes (kept in sync with the full checklist page) ──
  async function check(i, val = true) {
    (S.hist[TODAY] = S.hist[TODAY] || {})[i] = val;
    streakCache = null;
    const row = document.querySelectorAll('#pg-today .task-row')[i];
    if (row) row.classList.toggle('done', val);
    if (typeof updateProgress === 'function') updateProgress();
    if (val) { try { ls.set('nwLast', { date: TODAY, i, at: clock(nowMin()) }); } catch (e) {} }
    await api.post('/api/checklist/' + TODAY, { [i]: val });
  }
  async function journal(kind, task, data) {
    const r = await fetch('/api/journal', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ date: TODAY, kind, task, data }) }).then(r => r.json());
    S.journal.unshift({ id: r.id, date: TODAY, kind, task, data, created_at: new Date().toISOString() });
  }

  // ── groups: tasks with their own time stand alone; the rest share their block's window ──
  function groups() {
    const g = new Map();
    TASKS.filter(t => applies(t, TODAY)).forEach(t => {
      const own = taskAt(t) != null, b = blockOf(t);
      const k = own ? 'at' + t.i : 'b' + b.id;
      if (!g.has(k)) g.set(k, { start: own ? taskAt(t) : hm(b.start), end: own ? taskAt(t) + 60 : hm(b.end), name: own ? short(t.t) : b.name, color: b.color || 'var(--volt)', tasks: [] });
      g.get(k).tasks.push(t);
    });
    return [...g.values()].sort((a, b) => a.start - b.start);
  }
  const ordered = grp => { const o = grp.tasks.filter(isOpen); return o.filter(t => !S.later.includes(t.i)).concat(o.filter(t => S.later.includes(t.i))); };
  function state() {
    const n = nowMin(), gs = groups();
    let ci = -1;
    gs.forEach((g, i) => { if (g.start <= n) ci = i; });
    ci = Math.min(Math.max(ci, S.force), gs.length - 1); // "Start … now" pulls the next block forward
    const cur = ci >= 0 ? gs[ci] : null;
    return { gs, ci, cur, queue: cur ? ordered(cur) : [], catchUp: gs.slice(0, Math.max(ci, 0)).flatMap(ordered), next: gs[ci + 1] || null };
  }

  // ── icons ──
  const ICON = {
    check: '<polyline points="4 12.5 9.5 18 20 6"></polyline>',
    play: '<polygon points="7 4 20 12 7 20 7 4"></polygon>',
    sun: '<circle cx="12" cy="12" r="4.5"></circle><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"></path>',
    flame: '<path d="M12 22c4 0 7-3 7-7 0-5-4-7-5-12-3 2-4 5-4 8-1-1-2-2-2-4-2 2-3 5-3 8 0 4 3 7 7 7z"></path>',
    bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"></path>',
    book: '<path d="M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3"></path><path d="M20 4v14h-7"></path>',
    bar: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"></path>',
    drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"></path>',
    leaf: '<path d="M5 19c0-8 5-14 15-14 0 10-6 15-14 15"></path><path d="M5 19 13 11"></path>',
    scale: '<path d="M4 20h16M6 20l2-14h8l2 14"></path><path d="M12 9v3"></path>',
    star: '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"></path>',
    people: '<circle cx="9" cy="8" r="3.5"></circle><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"></path><circle cx="17" cy="9" r="2.5"></circle><path d="M16.5 14.5c2.5.2 4.3 2 5 5"></path>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"></path>'
  };
  const svg = (k, s = 22, w = 2.2) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round">${ICON[k]}</svg>`;

  // ── achievements ──
  const sum = (a, f) => a.reduce((t, x) => t + f(x), 0);
  function blockDoneDays(blockId) {
    return Object.keys(S.hist).filter(d => {
      const ts = TASKS.filter(t => t.b.id === blockId && applies(t, d));
      return ts.length && ts.every(t => done(t.i, d));
    });
  }
  function weekStudyMax() {
    const rows = typeof studyRows !== 'undefined' ? studyRows : [];
    let best = 0;
    rows.forEach(r => { const end = r.date, from = addDays(end, -6); best = Math.max(best, sum(rows.filter(x => x.date >= from && x.date <= end), x => x.minutes)); });
    return best;
  }
  function ironWeek() {
    const lift = typeof liftSessions !== 'undefined' ? [...liftSessions] : [];
    const byWeek = {};
    lift.forEach(d => { const t = new Date(d + 'T12:00:00'); const mon = addDays(d, -((t.getDay() + 6) % 7)); (byWeek[mon] = byWeek[mon] || new Set()).add(d); });
    const need = [0, 1, 2, 3, 4, 5, 6].filter(x => typeof isLiftDow === 'function' ? isLiftDow(x) : x > 0 && x < 6).length;
    return Math.max(0, ...Object.values(byWeek).map(s => s.size)) >= need ? need : Math.max(0, ...Object.values(byWeek).map(s => s.size));
  }
  function quietBack() {
    const days = typeof backEntries !== 'undefined' ? [...backEntries.values()].filter(e => e.severity <= 1).map(e => e.date) : [];
    return bestRun(days);
  }
  const minWeight = () => Math.min(Infinity, ...Object.values(S.weights));
  // Pounds regained (as muscle) since the first weigh-in at or under the cut goal
  function builtUp() {
    const hit = Object.keys(S.weights).sort().find(d => d >= (CONFIG.weight.since || '') && S.weights[d] <= CONFIG.weight.goal);
    if (!hit) return 0;
    const after = Object.keys(S.weights).filter(d => d >= hit).map(d => S.weights[d]);
    return Math.max(0, Math.max(...after) - CONFIG.weight.goal);
  }
  const BADGES = () => {
    const prayer = byName('Prayer'), scr = byName('Scriptures');
    const minister = TASKS.find(t => t.m.list === 'ministering');
    const sets = typeof liftSets !== 'undefined' ? liftSets.length : 0;
    const prs = typeof prCache !== 'undefined' ? Object.keys(prCache).length : 0;
    const perfect = Object.keys(S.hist).filter(d => { const ts = TASKS.filter(t => applies(t, d)); return ts.length && ts.every(t => done(t.i, d)); }).length;
    const sundays = S.quorum.events.filter(e => e.kind === 'sunday' && e.date <= TODAY && e.data.recorded).length;
    const w = minWeight();
    return [
      { id: 'dawn-patrol', name: 'Dawn Patrol', what: 'Finish the Movement block 7 times', ic: 'sun', have: blockDoneDays('cl-move').length, need: 7 },
      { id: 'first-light', name: 'First Light', what: 'Finish the whole Sacred Morning', ic: 'sun', have: Math.min(1, blockDoneDays('cl-morning').length), need: 1 },
      { id: 'prayer-30', name: 'Prayer 30', what: 'Pray 30 days in a row', ic: 'flame', have: prayer ? taskStreak(prayer).best : 0, need: 30 },
      { id: 'word-30', name: 'Word Every Day', what: 'Scriptures 30 days in a row', ic: 'book', have: scr ? taskStreak(scr).best : 0, need: 30 },
      { id: 'perfect-day', name: 'Perfect Day', what: 'Check off every task in a day', ic: 'star', have: Math.min(1, perfect), need: 1 },
      { id: 'protein-lock', name: 'Protein Lock', what: `Hit ${NUT.protein}g protein 7 days straight`, ic: 'drop', have: habits()[1].best, need: 7 },
      { id: 'pr-hunter', name: 'PR Hunter', what: 'Hold 10 personal records', ic: 'bolt', have: prs, need: 10 },
      { id: 'century', name: 'Century', what: 'Log 100 sets', ic: 'bar', have: sets, need: 100 },
      { id: 'iron-week', name: 'Iron Week', what: 'Lift every lift day in one week', ic: 'bar', have: ironWeek(), need: [1, 2, 4, 5].length },
      { id: 'scholar', name: 'Scholar', what: '10 study hours in 7 days', ic: 'book', have: Math.round(weekStudyMax() / 6) / 10, need: 10 },
      { id: 'quiet-back', name: 'Quiet Back', what: '7 days in a row at Static or quieter', ic: 'leaf', have: quietBack(), need: 7 },
      { id: 'minister-3', name: 'Shepherd', what: 'Minister 3 months in a row', ic: 'heart', have: minister ? taskStreak(minister).best : 0, need: 3 },
      { id: 'quorum-4', name: 'Quorum Builder', what: 'Record 4 quorum meetings', ic: 'people', have: sundays, need: 4 },
      { id: 'fast-1', name: 'First Fast', what: 'Finish a fast with a purpose', ic: 'flame', have: Math.min(1, S.fasts.filter(f => f.ended_at && f.intents.length).length), need: 1 },
      { id: 'sub-175', name: 'Sub-175', what: 'Weigh in under 175 lbs', ic: 'scale', have: isFinite(w) ? Math.max(0, CONFIG.weight.start - w) : 0, need: CONFIG.weight.start - 174.9, label: isFinite(w) ? `best ${w} lbs` : 'no weigh-ins' },
      ...(CONFIG.weight.then ? [{ id: 'rebuilt', name: 'Rebuilt', what: `Cut to ${CONFIG.weight.goal}, then build back to ${CONFIG.weight.then}`, ic: 'bolt', have: builtUp(), need: CONFIG.weight.then - CONFIG.weight.goal, label: builtUp() ? `${Math.round(builtUp() * 10) / 10} lbs back` : `cut to ${CONFIG.weight.goal} first` }] : []),
      { id: 'goal-weight', name: 'Goal Weight', what: `Weigh in at ${CONFIG.weight.goal} lbs`, ic: 'star', have: isFinite(w) ? Math.max(0, CONFIG.weight.start - w) : 0, need: CONFIG.weight.start - CONFIG.weight.goal, label: isFinite(w) ? `best ${w} lbs` : 'no weigh-ins' }
    ].map(b => ({ ...b, got: S.ach[b.id] || null, earned: b.have >= b.need }));
  };
  // First run records everything already earned quietly; after that each new one gets the full-screen moment
  async function checkBadges() {
    if (!S.ach) return;
    const first = !ls.get('achInit', false) && !Object.keys(S.ach).length;
    ls.set('achInit', true);
    const fresh = BADGES().filter(b => b.earned && !b.got);
    for (const b of fresh) {
      S.ach[b.id] = TODAY;
      api.post('/api/achievements', { id: b.id, unlocked_on: TODAY });
    }
    if (!first && fresh.length) celebrate(fresh[0], fresh.length - 1);
  }
  function celebrate(b, more) {
    const c = document.createElement('div');
    c.className = 'nw-full';
    const rays = [...Array(12)].map((_, i) => `<i style="--r:${i * 30}deg;animation-delay:${0.1 + (i % 3) * 0.04}s"></i>`).join('');
    c.innerHTML = `<span class="nw-mono" style="color:var(--volt)">Achievement unlocked</span>
      <div class="nw-burst">${rays}<span class="ic">${svg(b.ic, 54)}</span></div>
      <div class="nw-big">${esc(b.name)}</div>
      <span class="nw-mute" style="font-size:16px">${esc(b.what)}${more ? ` · and ${more} more` : ''}</span>
      <button class="nw-pill" style="width:100%;max-width:300px;background:var(--volt)">Nice</button>`;
    document.body.appendChild(c);
    try { navigator.vibrate && navigator.vibrate([30, 60, 30]); } catch (e) {}
    c.querySelector('button').onclick = () => c.remove();
  }
  function badgeCard(b, next) {
    const pct = b.got ? 100 : Math.min(100, Math.round(b.have / b.need * 100));
    const prog = b.label || `${Math.floor(b.have * 10) / 10} of ${Math.round(b.need * 10) / 10}`;
    const sub = b.got ? `${esc(b.what)} · ${nice(b.got)}` : `${esc(b.what)} · ${esc(prog)}`;
    return `<button class="nw-badge${b.got ? '' : ' locked'}" data-go="badges">
      <span class="ic">${svg(b.ic, 22, 2.4)}</span>
      <span class="tx"><b>${next && !b.got ? 'Next: ' : ''}${esc(b.name)}</b><span>${sub}</span>${b.got ? '' : `<span class="nw-bar"><i style="width:${pct}%"></i></span>`}</span>
    </button>`;
  }

  // ── NOW ──
  function fitTask(el) {
    if (!el) return;
    const words = el.textContent.trim().split(/\s+/).length;
    let size = 132;
    el.style.fontSize = size + 'px';
    const tooBig = () => el.scrollWidth > el.clientWidth + 1 || el.offsetHeight > size * 0.82 * Math.min(2, words) + 4;
    while (size > 34 && tooBig()) { size -= 4; el.style.fontSize = size + 'px'; }
  }
  let lastRenderedTask = null;
  function renderNow() {
    const mount = $('nowMount');
    if (!mount) return;
    const st = state(), cur = st.queue[0];
    document.documentElement.style.setProperty('--block', st.cur ? st.cur.color : 'var(--volt)');
    const todays = TASKS.filter(t => applies(t, TODAY));
    const segs = todays.map(t => `<span style="${done(t.i) ? `background:${t.b.color || 'var(--volt)'}` : ''}"></span>`).join('');
    let h = `<div class="nw-top"><span class="nw-day nw-cond">${DAYS[dow(TODAY)]}</span><span class="nw-mono nw-mute">${clock(nowMin())}</span></div>
      <div class="nw-segs" style="grid-template-columns:repeat(${todays.length},minmax(0,1fr))" aria-label="${todays.filter(t => done(t.i)).length} of ${todays.length} done">${segs}</div>`;
    if (S.fast) {
      const m = Math.max(0, Math.round((Date.now() - new Date(S.fast.started_at)) / 60000));
      h += `<div class="nw-fast"><span class="tx"><span class="nw-mono" style="color:var(--cyan)">Fasting since ${clock(new Date(S.fast.started_at).getHours() * 60 + new Date(S.fast.started_at).getMinutes())}</span><b>${Math.floor(m / 60)}h ${m % 60}m</b><span class="nw-mute" style="font-size:13px">${esc(S.fast.intents.join(' · ') || 'No intent recorded')}</span></span><button data-act="endfast">End fast</button></div>`;
    }
    if (cur) {
      const left = st.cur.end - nowMin();
      const s = taskStreak(cur);
      const st8 = cur.m.start;
      const startLbl = st8 === 'workout' ? `Start ${(CONFIG.workoutDays[todayWorkoutDay] || {}).name || 'lift'}` : st8 === 'pt' ? 'Start PT block' : st8 && st8.timer ? 'Start timer' : '';
      h += `<section class="nw-now" aria-live="polite">
        <span class="nw-eyebrow nw-mono">${esc(st.cur.name)} · ${left > 0 ? `${left} min left` : `ran past ${clock(st.cur.end)}`}</span>
        <h1 class="nw-task${lastRenderedTask !== cur.i ? ' enter' : ''}" id="nwTask">${esc(short(cur.t))}</h1>
        ${short(cur.t) !== cur.t ? `<span class="nw-mute" style="margin-top:-6px">${esc(cur.t)}</span>` : ''}
        <div class="nw-streak"><b>${s.cur}</b><span>Day streak<br><span class="nw-mute">Best ${s.best}</span></span></div>
        ${startLbl ? `<button class="nw-start" data-act="start" data-i="${cur.i}">${svg('play', 18, 2.6)} ${esc(startLbl)}</button>` : ''}
        <button class="nw-done" data-act="done" data-i="${cur.i}"><span>Done</span><span class="knob">${svg('check', 34, 3)}</span></button>
        <div class="nw-sub"><button data-act="later" data-i="${cur.i}">Later</button><button data-act="skip" data-i="${cur.i}">Skip today</button></div>
      </section>`;
      lastRenderedTask = cur.i;
    } else {
      const nx = st.next;
      h += `<section class="nw-between">
        <span class="nw-mono" style="color:var(--block)">${st.cur ? `${esc(st.cur.name)} done` : 'Day hasn’t started'}</span>
        <h1 class="nw-task" id="nwTask" style="font-size:72px">${st.cur ? 'Block done' : 'Rest up'}</h1>
        ${nx ? `<span class="nw-mute">${esc(nx.name)} starts at ${clock(nx.start)}.</span><button class="nw-pill" data-act="early" style="background:${nx.color}">Start ${esc(nx.name)} now</button>` : `<span class="nw-mute">That’s the whole day.</span>`}
      </section>`;
      lastRenderedTask = null;
    }
    // just did + up next
    const last = ls.get('nwLast', null);
    const ups = st.queue.slice(1, 4).concat(st.queue.length < 4 && st.next ? ordered(st.next).slice(0, 4 - st.queue.length) : []).slice(0, 3);
    h += `<div class="nw-list">`;
    if (last && last.date === TODAY && TASKS[last.i] && done(last.i)) h += `<div class="nw-row did"><span class="tag">${svg('check', 16, 2.6)}</span><span class="nm">${esc(TASKS[last.i].t)}</span><span class="nw-mono nw-mute">${esc(last.at)}</span></div>`;
    ups.forEach((t, i) => { h += `<div class="nw-row${i === 0 ? ' next1' : ''}"><span class="tag nw-mono">${i === 0 ? '&rarr;' : ''}</span><span class="nm">${esc(t.t)}</span><span class="nw-mono nw-mute">${taskStreak(t).cur}d</span></div>`; });
    h += `</div>`;
    if (st.catchUp.length) {
      h += `<div class="nw-sec"><span class="nw-mono nw-mute">Catch up · missed earlier</span><div class="nw-list">` +
        st.catchUp.slice(0, S.allCatch ? 99 : 5).map(t => `<div class="nw-row"><button class="nw-mini" data-act="done" data-i="${t.i}" aria-label="Mark ${esc(t.t)} done">${svg('check', 14, 2.6)}</button><span class="nm">${esc(t.t)}</span><span class="nw-mono nw-mute">${esc(t.b.name.split(' ')[0])}</span></div>`).join('') + `</div>${st.catchUp.length > 5 && !S.allCatch ? `<button class="nw-ghost" data-act="allcatch">+ ${st.catchUp.length - 5} more</button>` : ''}</div>`;
    }
    // Weekly items are due by Friday, monthly ones by the 20th
    const period = (label, list, isDone, unit, late) => list.length ? `<div class="nw-sec"><span class="nw-mono nw-mute">${label}</span><div class="nw-list">` +
      list.map(t => isDone(t.i)
        ? `<div class="nw-row did"><span class="tag">${svg('check', 16, 2.6)}</span><span class="nm">${esc(t.t)}</span><span class="nw-mono nw-mute">${taskStreak(t).cur} ${unit}</span></div>`
        : `<div class="nw-row"><button class="nw-mini" data-act="done" data-i="${t.i}" aria-label="Mark ${esc(t.t)} done">${svg('check', 14, 2.6)}</button><span class="nm">${esc(t.t)}</span><span class="nw-mono" style="color:${late ? 'var(--orange)' : 'var(--g6)'}">${late ? 'due' : 'open'}</span></div>`).join('') + `</div></div>` : '';
    h += period('This week', TASKS.filter(t => t.m.weekly), i => weekDone(i), 'wk', dow(TODAY) >= 5);
    h += period(`This month · ${MONTHS[Number(MONTH.slice(5)) - 1]}`, TASKS.filter(t => t.m.monthly), i => monthDone(i), 'mo', Number(TODAY.slice(8)) >= 20);
    if (!S.fast) h += `<button class="nw-ghost" data-act="fast" style="color:var(--cyan)">Start a fast</button>`;
    const hb = habits();
    h += `<div class="nw-tiles">` + hb.slice(0, 4).map(x => `<button class="nw-tile" data-go="streaks" style="background:${x.c}"><b>${x.cur}</b><span>${esc(x.n.replace(/ \d+g$/, ''))}</span></button>`).join('') + `</div>`;
    const bs = BADGES();
    const nextB = bs.filter(b => !b.got).sort((a, b) => (b.have / b.need) - (a.have / a.need))[0];
    if (nextB) h += badgeCard(nextB, true);
    if (S.quote) h += `<button class="nw-quote" data-act="quote" aria-label="Show another quote"><span class="nw-mono nw-mute">From your quotes</span><p>${esc(S.quote.text)}</p></button>`;
    h += `<div class="nw-links"><button class="nw-ghost" data-act="page" data-page="today">Full checklist</button><button class="nw-ghost" data-go="goals">Goals</button><button class="nw-ghost" data-go="quorum">Quorum</button><button class="nw-ghost" data-go="journal">Journal</button></div>`;
    mount.innerHTML = h;
    if (cur) fitTask($('nwTask'));
  }

  function openPage(id) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    const pg = $('pg-' + id);
    if (pg) { pg.classList.add('active'); pg.scrollTop = 0; }
    const btn = [...document.querySelectorAll('.nav-item')].find(b => (b.getAttribute('onclick') || '').includes(`'${id}'`));
    if (btn) btn.classList.add('active');
    if (id === 'now') renderNow();
    if (id === 'you') renderYou();
  }
  window.showPage = (id, btn) => openPage(id);

  document.addEventListener('click', e => {
    const el = e.target.closest('[data-act],[data-go]');
    if (!el || !el.closest('#nowMount, #youMount')) return;
    if (el.dataset.go) { S.you = el.dataset.go; openPage('you'); return; }
    const i = el.dataset.i != null ? Number(el.dataset.i) : null, t = i != null ? TASKS[i] : null;
    const a = el.dataset.act;
    if (a === 'done') { el.classList.add('go'); try { navigator.vibrate && navigator.vibrate(18); } catch (er) {} setTimeout(() => complete(t), 220); }
    else if (a === 'later') { S.later = S.later.filter(x => x !== i).concat(i); try { sessionStorage.setItem('nw_later_' + TODAY, JSON.stringify(S.later)); } catch (er) {} renderNow(); showToast(`${short(t.t)} moved to the end`, true); }
    else if (a === 'skip') { (S.skipMap[TODAY] = S.skipMap[TODAY] || new Set()).add(i); journal('skip', t.t, {}); streakCache = null; renderNow(); showToast(`Skipped ${short(t.t)} today. Streak holds.`, true); }
    else if (a === 'early') { S.force = state().ci + 1; try { sessionStorage.setItem('nw_force_' + TODAY, String(S.force)); } catch (er) {} renderNow(); }
    else if (a === 'start') startTask(t);
    else if (a === 'fast') openFastSheet();
    else if (a === 'endfast') endFastSheet();
    else if (a === 'page') openPage(el.dataset.page);
    else if (a === 'allcatch') { S.allCatch = true; renderNow(); }
    else if (a === 'quote') nextQuote();
  });

  async function complete(t, after) {
    if (t.m.list || t.m.scripture || t.m.prompts || t.m.sheet) return openTaskSheet(t);
    await check(t.i);
    finished(t, after);
  }
  function finished(t, extra) {
    streakCache = null;
    const s = taskStreak(t);
    showToast(`${short(t.t)} · ${t.m.monthly ? s.cur + ' month' + (s.cur === 1 ? '' : 's') : s.cur + ' day streak'}${s.cur > 1 && s.cur >= s.best ? ' · best yet' : ''}${extra ? ' · ' + extra : ''}`, true);
    renderNow();
    checkBadges();
  }

  // ── sheets ──
  let sheet, scrim, onSave = null;
  function ensureSheet() {
    if (sheet) return;
    scrim = document.createElement('div'); scrim.className = 'nw-scrim';
    sheet = document.createElement('form'); sheet.className = 'nw-sheet'; sheet.setAttribute('aria-labelledby', 'nwSheetTitle');
    document.body.append(scrim, sheet);
    scrim.onclick = closeSheet;
    sheet.addEventListener('submit', async e => { e.preventDefault(); if (onSave) { const fn = onSave; onSave = null; await fn(); } });
  }
  function openSheet(html, save) {
    ensureSheet();
    sheet.innerHTML = `<span class="nw-grab"></span>${html}`;
    onSave = save;
    scrim.classList.add('show'); sheet.classList.add('show');
    sheet.scrollTop = 0;
  }
  function closeSheet() { if (!sheet) return; scrim.classList.remove('show'); sheet.classList.remove('show'); onSave = null; renderNow(); }
  const head = (t, title, color) => `<span class="nw-mono" style="color:${color || 'var(--block)'}">${esc(t ? t.b.name : '')} · ${clock(nowMin())}</span><h2 id="nwSheetTitle">${esc(title)}</h2>`;
  const foot = (label = 'Save', skip = 'Done, no note') => `<button class="nw-pill" type="submit">${esc(label)}</button>${skip ? `<button class="nw-ghost" type="button" data-skip>${esc(skip)}</button>` : ''}`;
  function wireSkip(fn) { const b = sheet.querySelector('[data-skip]'); if (b) b.onclick = fn; }

  function openTaskSheet(t) {
    if (t.m.list) return listSheet(t.m.list, t);
    if (t.m.scripture) return scriptureSheet(t);
    if (t.m.sheet === 'quorum') return quorumSheet(t);
    if (t.m.sheet === 'activity') return activitySheet(t);
    if (t.m.sheet === 'presidency') return presidencySheet(t);
    const ps = t.m.prompts;
    openSheet(head(t, short(t.t)) + ps.map((p, k) => `<div class="nw-field"><label for="nwp${k}">${esc(p.q)}</label>${p.short
      ? `<input id="nwp${k}" placeholder="${esc(p.ph || '')}" autocomplete="off">`
      : `<textarea id="nwp${k}" class="${p.tall ? 'tall' : ''}" placeholder="${esc(p.ph || '')}"></textarea>`}</div>`).join('') + foot(), async () => {
      const answers = ps.map((p, k) => ({ q: p.q, a: $('nwp' + k).value.trim() })).filter(x => x.a);
      if (answers.length) await journal('prompt', t.t, { answers });
      closeSheet(); await check(t.i); finished(t);
    });
    wireSkip(async () => { closeSheet(); await check(t.i); finished(t); });
    setTimeout(() => { const f = $('nwp0'); if (f) f.focus(); }, 320);
  }

  // Quick-add lists (prayer, ministering, fasting): add one, then the next; recurring items show with counts
  function counts(kind) {
    const c = {};
    if (kind === 'fast') S.fasts.forEach(f => f.intents.forEach(n => { c[n] = (c[n] || 0) + 1; }));
    else S.journal.filter(j => j.kind === kind && j.date >= addDays(TODAY, -365)).forEach(j => (j.data.items || []).forEach(n => { c[n] = (c[n] || 0) + 1; }));
    if (kind === 'fast') counts('prayer').forEach(([n]) => { if (!(n in c)) c[n] = 0; });
    return Object.entries(c).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }
  function listUI(kind, picked, label) {
    const draw = () => {
      $('nwLi').innerHTML = picked.length ? picked.map((n, k) => `<div class="nw-li"><span>${esc(n)}</span><button type="button" data-rm="${k}" aria-label="Remove ${esc(n)}">✕</button></div>`).join('')
        : '<span class="nw-mute" style="font-size:14px">Nothing added yet. Type one or tap a chip.</span>';
      const cs = counts(kind).filter(([n]) => !picked.includes(n));
      $('nwChips').innerHTML = cs.length ? cs.map(([n, c]) => `<button type="button" data-add="${esc(n)}">${esc(n)}<b>${c ? c + '×' : 'new'}</b></button>`).join('') : '<span class="nw-mute" style="font-size:13px">Things you add show up here next time.</span>';
      $('nwLi').querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { picked.splice(Number(b.dataset.rm), 1); draw(); });
      $('nwChips').querySelectorAll('[data-add]').forEach(b => b.onclick = () => { picked.push(b.dataset.add); draw(); });
    };
    const html = `<div class="nw-field"><label for="nwAdd">${esc(label)}</label>
        <div class="nw-addrow"><input id="nwAdd" placeholder="Add one, then the next" autocomplete="off"><button type="button" class="nw-addbtn" id="nwAddBtn" aria-label="Add">+</button></div></div>
      <div id="nwLi" style="display:flex;flex-direction:column;gap:6px"></div>
      <span class="nw-mono nw-mute">Quick add · times so far</span><div id="nwChips" class="nw-chips"></div>`;
    const wire = () => {
      const inp = $('nwAdd');
      const add = () => { const v = inp.value.trim(); if (v && !picked.includes(v)) picked.push(v); inp.value = ''; draw(); inp.focus(); };
      $('nwAddBtn').onclick = add;
      inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
      draw();
    };
    const flush = () => { const v = $('nwAdd').value.trim(); if (v && !picked.includes(v)) picked.push(v); };
    return { html, wire, flush };
  }
  function listSheet(kind, t) {
    const picked = [];
    const ministering = kind === 'ministering';
    const ui = listUI(kind, picked, ministering ? 'Who did you minister to?' : 'What did you pray for?');
    const hows = ['Visit', 'Text', 'Call', 'At church', 'Card or treat'];
    openSheet(head(t, ministering ? 'Ministering' : 'Prayer') + ui.html + (ministering ? `
      <div class="nw-sec"><span class="nw-lbl">How</span><div class="nw-chips" id="nwHow">${hows.map(x => `<button type="button" aria-pressed="false" data-how="${x}">${x}</button>`).join('')}</div></div>
      <div class="nw-field"><label for="nwNote">Notes</label><textarea id="nwNote" placeholder="How they're doing, anything to follow up on"></textarea></div>` : '') + foot(), async () => {
      ui.flush();
      const data = { items: picked.slice() };
      if (ministering) { data.how = [...sheet.querySelectorAll('#nwHow [aria-pressed="true"]')].map(b => b.dataset.how); data.note = $('nwNote').value.trim(); }
      if (picked.length || data.note) await journal(kind, t.t, data);
      closeSheet(); await check(t.i); finished(t);
    });
    ui.wire();
    if (ministering) sheet.querySelectorAll('#nwHow button').forEach(b => b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'));
    wireSkip(async () => { closeSheet(); await check(t.i); finished(t); });
  }

  // Scripture position: "Alma 32" yesterday → "Alma 33" today; verse ranges continue; books roll over
  const BOM = [['1 Nephi', 22], ['2 Nephi', 33], ['Jacob', 7], ['Enos', 1], ['Jarom', 1], ['Omni', 1], ['Words of Mormon', 1], ['Mosiah', 29], ['Alma', 63], ['Helaman', 16], ['3 Nephi', 30], ['4 Nephi', 1], ['Mormon', 9], ['Ether', 15], ['Moroni', 10]];
  const BOM_TOTAL = BOM.reduce((t, b) => t + b[1], 0);
  const ALIAS = { '1 ne': '1 Nephi', '2 ne': '2 Nephi', 'jac': 'Jacob', 'w of m': 'Words of Mormon', 'wom': 'Words of Mormon', 'mos': 'Mosiah', 'hel': 'Helaman', '3 ne': '3 Nephi', '4 ne': '4 Nephi', 'morm': 'Mormon', 'eth': 'Ether', 'moro': 'Moroni', 'dc': 'D&C', 'd&c': 'D&C', 'd & c': 'D&C' };
  function parseRef(s) {
    const m = String(s).trim().match(/^(.+?)\s*(\d+)(?::(\d+)(?:\s*[-–]\s*(\d+))?)?$/);
    if (!m) return null;
    const raw = m[1].replace(/\.$/, '').trim(), key = raw.toLowerCase();
    const book = ALIAS[key] || (BOM.find(b => b[0].toLowerCase() === key) || [raw.replace(/\b\w/g, c => c.toUpperCase())])[0];
    return { book, ch: Number(m[2]), v1: m[3] ? Number(m[3]) : null, v2: m[4] ? Number(m[4]) : (m[3] ? Number(m[3]) : null) };
  }
  function nextRef(s) {
    const r = parseRef(s);
    if (!r) return '';
    if (r.v2) return `${r.book} ${r.ch}:${r.v2 + 1}`;
    const i = BOM.findIndex(b => b[0] === r.book);
    if (i >= 0 && r.ch >= BOM[i][1]) return i + 1 < BOM.length ? `${BOM[i + 1][0]} 1` : '1 Nephi 1';
    return `${r.book} ${r.ch + 1}`;
  }
  function bomAt(s) { const r = parseRef(s), i = r ? BOM.findIndex(b => b[0] === r.book) : -1; return i < 0 ? null : BOM.slice(0, i).reduce((t, b) => t + b[1], 0) + r.ch; }
  function lastRef() {
    const e = S.journal.find(j => j.kind === 'scripture' && (j.data.passages || []).some(p => parseRef(p.ref)));
    return e ? e.data.passages.filter(p => parseRef(p.ref)).pop().ref : '';
  }
  function scriptureSheet(t) {
    const last = lastRef(), next = last ? nextRef(last) : '';
    const at = last ? bomAt(last) : null;
    const entry = (k, ref) => `<div class="nw-field nw-sref" data-k="${k}"><label for="nwRef${k}">${k ? 'Then' : 'Read'}</label>
      <input id="nwRef${k}" value="${esc(ref)}" placeholder="Alma 33 or Alma 33:1-20" autocomplete="off">
      <textarea id="nwLearn${k}" placeholder="What stood out? One idea to carry today"></textarea></div>`;
    openSheet(head(t, 'Scriptures') + (last ? `<div style="display:flex;flex-direction:column;gap:6px"><span class="nw-mono nw-mute">Last time: ${esc(last)} · picking up at ${esc(next)}</span>${at ? `<span class="nw-bar" style="margin:0"><i style="width:${Math.round(at / BOM_TOTAL * 100)}%;background:var(--block)"></i></span><span class="nw-mono nw-mute">Book of Mormon · chapter ${at} of ${BOM_TOTAL}</span>` : ''}</div>` : '') +
      `<div id="nwRefs" style="display:flex;flex-direction:column;gap:14px">${entry(0, next)}</div>
      <button class="nw-ghost" type="button" id="nwAddRef">+ Add another passage</button>` + foot(), async () => {
      const passages = [...sheet.querySelectorAll('.nw-sref')].map((_, k) => ({ ref: $('nwRef' + k).value.trim(), learn: $('nwLearn' + k).value.trim() })).filter(p => p.ref || p.learn);
      if (passages.length) await journal('scripture', t.t, { passages });
      closeSheet(); await check(t.i);
      const lr = lastRef();
      finished(t, lr ? `next: ${nextRef(lr)}` : '');
    });
    $('nwAddRef').onclick = () => {
      const k = sheet.querySelectorAll('.nw-sref').length;
      $('nwRefs').insertAdjacentHTML('beforeend', entry(k, nextRef($('nwRef' + (k - 1)).value)));
      $('nwLearn' + k).focus();
    };
    wireSkip(async () => { closeSheet(); await check(t.i); finished(t); });
  }

  // ── fasting ──
  function openFastSheet() {
    const picked = [];
    const ui = listUI('fast', picked, 'What are you fasting for?');
    openSheet(`<span class="nw-mono" style="color:var(--cyan)">Starts now · ${clock(nowMin())}</span><h2 id="nwSheetTitle">Fast</h2>` + ui.html + foot('Start fast', 'Cancel'), async () => {
      ui.flush();
      const r = await fetch('/api/fasts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ intents: picked }) }).then(r => r.json());
      if (r.ok) { S.fast = { id: r.id, started_at: new Date().toISOString(), ended_at: null, intents: picked.slice() }; S.fasts.unshift(S.fast); }
      closeSheet();
      showToast(picked.length ? `Fasting for ${picked.length === 1 ? picked[0] : picked.length + ' things'}` : 'Fast started', true);
    });
    ui.wire();
    wireSkip(closeSheet);
  }
  function endFastSheet() {
    const f = S.fast, m = Math.round((Date.now() - new Date(f.started_at)) / 60000);
    openSheet(`<span class="nw-mono" style="color:var(--cyan)">${Math.floor(m / 60)}h ${m % 60}m</span><h2 id="nwSheetTitle">End fast</h2>
      <span class="nw-mute">For: ${esc(f.intents.join(' · ') || 'no intent recorded')}</span>
      <div class="nw-field"><label for="nwFastNote">Anything you noticed or felt?</label><textarea id="nwFastNote" placeholder="Optional"></textarea></div>` + foot('End fast', 'Keep fasting'), async () => {
      const note = $('nwFastNote').value.trim();
      await api.post('/api/fasts', { id: f.id, note });
      f.ended_at = new Date().toISOString(); f.note = note; S.fast = null;
      closeSheet(); showToast(`Fast ended · ${Math.floor(m / 60)}h ${m % 60}m · saved to Journal`, true); checkBadges();
    });
    wireSkip(closeSheet);
  }

  // ── Start: workout mode for lifts and PT, a timer for everything else ──
  function startTask(t) {
    const st = t.m.start;
    if (st === 'workout' || st === 'pt') {
      const day = st === 'pt' ? 'pt' : todayWorkoutDay;
      if (!day || (st === 'workout' && CONFIG.workoutDays[day] && CONFIG.workoutDays[day].daily)) { showToast('No lift on the schedule today', true); return; }
      S.pending = { i: t.i, day };
      goPage('lift');
      const pill = document.querySelectorAll('.day-pill')[PILL_KEYS.indexOf(day)];
      if (pill) showWorkout(day, pill);
      startWorkoutMode();
      return;
    }
    if (st && st.timer) { ls.set('nwTimer', { i: t.i, kind: st.timer, subject: st.subject || '', start: Date.now() }); showTimer(); }
  }
  // Workout mode calls this when it reaches the end: check the matching task
  window.onWorkoutModeDone = async day => {
    const t = S.pending && S.pending.day === day ? TASKS[S.pending.i]
      : TASKS.find(x => (day === 'pt' ? x.m.start === 'pt' : x.m.start === 'workout') && applies(x, TODAY));
    S.pending = null;
    if (t && !done(t.i)) { await check(t.i); finished(t, 'logged from workout mode'); }
  };
  let timerTick = null;
  function showTimer() {
    const tm = ls.get('nwTimer', null);
    if (!tm || !TASKS[tm.i]) return;
    const t = TASKS[tm.i];
    let el = $('nwTimer');
    if (!el) { el = document.createElement('div'); el.id = 'nwTimer'; el.className = 'nw-full'; document.body.appendChild(el); }
    el.innerHTML = `<span class="nw-mono" style="color:var(--volt)">${esc(t.b.name)} · started ${clock(new Date(tm.start).getHours() * 60 + new Date(tm.start).getMinutes())}</span>
      <div class="nw-big" style="color:var(--white);font-size:64px">${esc(short(t.t))}</div>
      <div class="nw-clock" id="nwClock">0:00</div>
      <button class="nw-pill" id="nwFinish" style="width:100%;max-width:320px;background:var(--volt)">Finish</button>
      <button class="nw-ghost" id="nwCancel">Cancel timer</button>`;
    const tick = () => { const s = Math.floor((Date.now() - tm.start) / 1000); const c = $('nwClock'); if (c) c.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
    tick(); clearInterval(timerTick); timerTick = setInterval(tick, 1000);
    let wake = null; try { navigator.wakeLock.request('screen').then(w => { wake = w; }).catch(() => {}); } catch (e) {}
    const close = () => { clearInterval(timerTick); el.remove(); ls.set('nwTimer', null); if (wake) wake.release().catch(() => {}); };
    $('nwCancel').onclick = close;
    $('nwFinish').onclick = () => { const min = Math.max(1, Math.round((Date.now() - tm.start) / 60000)); close(); finishTimer(t, tm, min); };
  }
  function finishTimer(t, tm, min) {
    const isStudy = tm.kind === 'study', isSwim = tm.kind === 'swim';
    openSheet(head(t, short(t.t)) + `<div class="nw-field"><label for="nwMin">Minutes</label><input id="nwMin" inputmode="numeric" value="${min}"></div>` +
      (isStudy || isSwim ? `<div class="nw-field"><label for="nwTNote">${isStudy ? 'What did you study?' : 'How did it feel?'}</label><textarea id="nwTNote" placeholder="${isStudy ? 'Week 6 reading' : '1,000 yd, easy pace'}"></textarea></div>` : '') +
      foot(isStudy ? 'Log study' : isSwim ? 'Log swim' : 'Log it', null), async () => {
      const m = Math.max(0, Number($('nwMin').value) || min), note = $('nwTNote') ? $('nwTNote').value.trim() : '';
      if (isStudy) { await api.post('/api/study', { date: TODAY, subject: tm.subject || 'Study', minutes: m, notes: note }); if (typeof loadStudy === 'function') loadStudy(); }
      if (isSwim && !(typeof swimSessions !== 'undefined' && swimSessions.has(TODAY))) await api.post('/api/swim-sessions', { date: TODAY, summary: `${m} min${note ? ' · ' + note : ''}`, image_keys: [] });
      closeSheet(); await check(t.i); finished(t, `${m} min logged`);
    });
  }

  // ── deacons quorum ──
  const roster = () => S.quorum.roster.filter(r => r.active);
  const ev = (kind, date) => S.quorum.events.find(e => e.kind === kind && e.date === date);
  async function saveEvent(kind, date, data) {
    await api.post('/api/quorum', { event: { date, kind, data } });
    S.quorum.events = S.quorum.events.filter(e => !(e.kind === kind && e.date === date)).concat([{ date, kind, data }]).sort((a, b) => b.date.localeCompare(a.date));
  }
  // Saving a record from the Quorum page also checks off the matching task (today, or this month for monthly ones)
  async function autoCheck(sheetKind, date) {
    const t = TASKS.find(x => x.m.sheet === sheetKind && (x.m.monthly ? date.slice(0, 7) === MONTH : date === TODAY && applies(x, TODAY)));
    if (t && !(t.m.monthly ? monthDone(t.i) : done(t.i))) await check(t.i);
  }
  async function addMember(name, role = 'member') {
    const r = await fetch('/api/quorum', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ roster: { name, role } }) }).then(r => r.json());
    S.quorum.roster.push({ id: r.id, name, role, active: 1 });
  }
  // How many times each deacon has had each assignment, for fair rotation
  function tally() {
    const c = {};
    roster().forEach(r => { c[r.name] = { opening: 0, closing: 0, lesson: 0, conducting: 0, there: 0, last: '' }; });
    const sundays = S.quorum.events.filter(e => e.kind === 'sunday' && e.date <= TODAY);
    sundays.forEach(e => {
      const d = e.data;
      [['opening', d.opening], ['closing', d.closing], ['lesson', d.lesson_by], ['conducting', d.conducting]].forEach(([k, n]) => { if (c[n]) { c[n][k]++; if (e.date > c[n].last) c[n].last = e.date; } });
      (d.attendance || []).forEach(n => { if (c[n]) c[n].there++; });
    });
    return { c, recorded: sundays.filter(e => e.data.recorded).length };
  }
  const pickOpts = (val, kind) => {
    const t = tally().c;
    const names = roster().map(r => r.name);
    const opts = names.slice().sort((a, b) => kind && t[a] && t[b] ? (t[a][kind] - t[b][kind]) || a.localeCompare(b) : a.localeCompare(b));
    return `<option value="">Choose…</option>` + opts.map(n => `<option${n === val ? ' selected' : ''}>${esc(n)}${kind && t[n] ? ` (${t[n][kind]})` : ''}</option>`).join('') + `<option${val === 'Adult leader' ? ' selected' : ''}>Adult leader</option>` + (val && !names.includes(val) && val !== 'Adult leader' ? `<option selected>${esc(val)}</option>` : '');
  };
  const optVal = sel => sel.value.replace(/ \(\d+\)$/, '');
  const sel = (id, label, val, kind) => `<div class="nw-field"><label for="${id}">${label}</label><select id="${id}">${pickOpts(val, kind)}</select></div>`;
  const emptyRoster = () => roster().length ? '' : `<div class="nw-card"><span class="nw-mute" style="font-size:14px">No deacons on the roster yet. Add them in You → Quorum, or add one here:</span><div class="nw-addrow"><input id="nwNewDeacon" placeholder="First name" autocomplete="off" style="background:var(--ink);color:var(--white);border:1.5px solid var(--g3);border-radius:16px;padding:12px;font:16px var(--body)"><button type="button" class="nw-addbtn" id="nwNewDeaconBtn" aria-label="Add deacon">+</button></div></div>`;
  function wireNewDeacon(reopen) {
    const b = $('nwNewDeaconBtn');
    if (b) b.onclick = async () => { const v = $('nwNewDeacon').value.trim(); if (v) { await addMember(v); reopen(); } };
  }
  function sundayFields(d, withAttendance) {
    return emptyRoster() +
      sel('nwConducting', 'Conducting', d.conducting || (roster().find(r => r.role === 'president') || {}).name, 'conducting') +
      sel('nwOpening', 'Opening prayer', d.opening, 'opening') +
      sel('nwLessonBy', 'Lesson taught by', d.lesson_by, 'lesson') +
      `<div class="nw-field"><label for="nwTopic">Lesson topic</label><input id="nwTopic" value="${esc(d.topic || '')}" placeholder="Come, Follow Me reading or topic" autocomplete="off"></div>` +
      sel('nwClosing', 'Closing prayer', d.closing, 'closing') +
      (withAttendance ? `<div class="nw-sec"><span class="nw-lbl">Who came</span><div class="nw-chips" id="nwAtt">${roster().map(r => `<button type="button" aria-pressed="${(d.attendance || []).includes(r.name)}" data-n="${esc(r.name)}">${esc(r.name)}</button>`).join('')}</div></div>` : '') +
      `<div class="nw-field"><label for="nwQNotes">Notes</label><textarea id="nwQNotes" placeholder="Announcements, who needs a check-in, ideas">${esc(d.notes || '')}</textarea></div>`;
  }
  function readSunday(base) {
    return { ...base, conducting: optVal($('nwConducting')), opening: optVal($('nwOpening')), lesson_by: optVal($('nwLessonBy')), topic: $('nwTopic').value.trim(), closing: optVal($('nwClosing')), notes: $('nwQNotes').value.trim(),
      ...($('nwAtt') ? { attendance: [...sheet.querySelectorAll('#nwAtt [aria-pressed="true"]')].map(b => b.dataset.n) } : {}) };
  }
  function toggleChips(id) { sheet.querySelectorAll(`#${id} button`).forEach(b => b.onclick = () => b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true')); }
  function quorumSheet(t, date = TODAY, plan = false) {
    const cur = (ev('sunday', date) || {}).data || {};
    const reopen = () => quorumSheet(t, date, plan);
    openSheet(`<span class="nw-mono" style="color:var(--block)">${plan ? 'Plan' : 'Record'} · ${nice(date)}</span><h2 id="nwSheetTitle">Quorum meeting</h2>` + sundayFields(cur, !plan) + foot(plan ? 'Save plan' : 'Save meeting', plan ? 'Cancel' : 'Done, no record'), async () => {
      await saveEvent('sunday', date, readSunday({ ...cur, recorded: plan ? !!cur.recorded : true }));
      closeSheet();
      if (t) { await check(t.i); finished(t); } else { if (!plan) await autoCheck('quorum', date); showToast(plan ? 'Plan saved' : 'Meeting saved', true); renderYou(); checkBadges(); }
    });
    toggleChips('nwAtt'); wireNewDeacon(reopen);
    wireSkip(async () => { closeSheet(); if (t && !plan) { await check(t.i); finished(t); } });
  }
  function activitySheet(t, date) {
    date = date || nextDow(3);
    const cur = (ev('activity', date) || {}).data || {};
    openSheet(`<span class="nw-mono" style="color:var(--block)">Youth activity · ${nice(date)}</span><h2 id="nwSheetTitle">${t && t.t.startsWith('Prep') ? 'Prep activity' : 'Activity'}</h2>` +
      `<div class="nw-field"><label for="nwAct">Activity</label><input id="nwAct" value="${esc(cur.title || '')}" placeholder="What are you doing?" autocomplete="off"></div>` +
      `<div class="nw-sec"><span class="nw-lbl">Deacons in charge</span><div class="nw-chips" id="nwLead">${roster().map(r => `<button type="button" aria-pressed="${(cur.leads || []).includes(r.name)}" data-n="${esc(r.name)}">${esc(r.name)}</button>`).join('') || '<span class="nw-mute" style="font-size:13px">Add deacons in You → Quorum</span>'}</div></div>` +
      `<div class="nw-field"><label for="nwNeed">To bring or set up</label><textarea id="nwNeed" placeholder="Supplies, rides, permission slips">${esc(cur.needs || '')}</textarea></div>` +
      `<div class="nw-field"><label for="nwHow2">How it went</label><textarea id="nwHow2" placeholder="Fill in after">${esc(cur.notes || '')}</textarea></div>` + foot('Save', t ? 'Done, no notes' : 'Cancel'), async () => {
      await saveEvent('activity', date, { ...cur, title: $('nwAct').value.trim(), leads: [...sheet.querySelectorAll('#nwLead [aria-pressed="true"]')].map(b => b.dataset.n), needs: $('nwNeed').value.trim(), notes: $('nwHow2').value.trim() });
      closeSheet();
      if (t) { await check(t.i); finished(t); } else { showToast('Activity saved', true); renderYou(); }
    });
    toggleChips('nwLead');
    wireSkip(async () => { closeSheet(); if (t) { await check(t.i); finished(t); } });
  }
  function openActions() { return S.quorum.events.filter(e => e.kind === 'presidency').flatMap(e => (e.data.actions || []).map((a, k) => ({ ...a, date: e.date, k }))).filter(a => !a.done); }
  function presidencySheet(t, date = TODAY) {
    const cur = (ev('presidency', date) || {}).data || {};
    const actions = (cur.actions || []).slice();
    const carried = openActions().filter(a => a.date !== date);
    const draw = () => {
      $('nwActs').innerHTML = actions.map((a, k) => `<div class="nw-li"><span>${esc(a.text)}${a.owner ? ` <span class="nw-mute">· ${esc(a.owner)}</span>` : ''}</span><button type="button" data-rm="${k}" aria-label="Remove">✕</button></div>`).join('') || '<span class="nw-mute" style="font-size:13px">No action items yet.</span>';
      $('nwActs').querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { actions.splice(Number(b.dataset.rm), 1); draw(); });
    };
    const pres = S.quorum.roster.filter(r => r.active && r.role !== 'member');
    openSheet(`<span class="nw-mono" style="color:var(--block)">${nice(date)}</span><h2 id="nwSheetTitle">Presidency meeting</h2>` +
      `<div class="nw-sec"><span class="nw-lbl">Who was there</span><div class="nw-chips" id="nwPres">${(pres.length ? pres : roster()).map(r => `<button type="button" aria-pressed="${(cur.attendees || []).includes(r.name)}" data-n="${esc(r.name)}">${esc(r.name)}${r.role !== 'member' ? ` · ${esc(r.role)}` : ''}</button>`).join('') || '<span class="nw-mute" style="font-size:13px">Set presidency roles in You → Quorum</span>'}</div></div>` +
      (carried.length ? `<div class="nw-card"><span class="nw-mono nw-mute">Open from earlier</span>${carried.map(a => `<span style="font-size:14px">${esc(a.text)}${a.owner ? ` · ${esc(a.owner)}` : ''}</span>`).join('')}</div>` : '') +
      `<div class="nw-field"><label for="nwAgenda">Agenda and notes</label><textarea id="nwAgenda" class="tall" placeholder="Who needs a visit, upcoming lessons and activities, callings">${esc(cur.notes || '')}</textarea></div>` +
      `<div class="nw-field"><label for="nwActIn">Action items</label><div class="nw-addrow"><input id="nwActIn" placeholder="What, then who (e.g. Invite Sam to activity — Eli)" autocomplete="off"><button type="button" class="nw-addbtn" id="nwActAdd" aria-label="Add action item">+</button></div></div>
      <div id="nwActs" style="display:flex;flex-direction:column;gap:6px"></div>` + foot('Save meeting', t ? 'Done, no notes' : 'Cancel'), async () => {
      addAct();
      await saveEvent('presidency', date, { ...cur, attendees: [...sheet.querySelectorAll('#nwPres [aria-pressed="true"]')].map(b => b.dataset.n), notes: $('nwAgenda').value.trim(), actions });
      closeSheet();
      if (t) { await check(t.i); finished(t); } else { await autoCheck('presidency', date); showToast('Meeting saved', true); renderYou(); }
    });
    const addAct = () => { const v = $('nwActIn').value.trim(); if (!v) return; const [text, owner] = v.split(/\s+[—-]\s+/); actions.push({ text: text.trim(), owner: (owner || '').trim(), done: false }); $('nwActIn').value = ''; draw(); };
    $('nwActAdd').onclick = addAct;
    $('nwActIn').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addAct(); } });
    toggleChips('nwPres'); draw();
    wireSkip(async () => { closeSheet(); if (t) { await check(t.i); finished(t); } });
  }

  // ── GOALS (yearly; definitions and hand-logged progress live in D1, auto ones count from the app) ──
  const fmtG = (v, unit) => {
    if (v == null) return '—';
    if (unit === '$') return '$' + (v >= 1e6 ? Math.round(v / 1e4) / 100 + 'M' : v >= 1000 ? Math.round(v / 100) / 10 + 'k' : Math.round(v));
    if (unit === 'sec') return `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, '0')}`;
    return Math.round(v * 10) / 10 + (unit && unit !== 'x' ? ' ' + unit : '');
  };
  const SOURCE_WHY = {
    swims: 'Counts swim days: the swim log or the swim task.', double: 'Counts days with both a swim and a lift.',
    fasts: 'Counts fasts you start in the app.', visits: 'Counts ministering entries marked Visit.',
    study60: 'Counts days with an hour or more in the study log.', noflare: 'Days since the back log last hit Loud (3) or worse.'
  };
  const sourceWhy = g => g.source.startsWith('task:') ? `Counts days you check off “${g.source.slice(5)}”.` : g.source === 'weight'
    ? (g.weight.phase === 'cut' ? `Cutting to ${g.weight.target} lbs first, then building back to ${g.weight.then} with muscle.` : `Cut done (low ${g.weight.lowest} lbs). Now building to ${g.weight.target} with muscle.`)
    : SOURCE_WHY[g.source] || '';
  function goalPct(g) {
    if (g.kind === 'done') return g.done ? 100 : 0;
    if (g.value == null || !g.target) return 0;
    if (g.source === 'weight') {
      const w = CONFIG.weight;
      return g.weight.phase === 'cut' ? (w.start - g.value) / (w.start - w.goal) * 100 : (g.value - w.goal) / (w.then - w.goal) * 100;
    }
    if (g.kind === 'best_low') return g.done ? 100 : 0;
    return g.value / g.target * 100;
  }
  const goalLive = () => S.goals && TODAY >= `${S.goals.year}-01-01` && TODAY <= `${S.goals.year}-12-31`;
  function goalRow(g) {
    const pct = Math.max(0, Math.min(100, goalPct(g)));
    const tick = g.expected != null && g.target ? Math.min(100, g.expected / g.target * 100) : null;
    const live = goalLive();
    const val = g.kind === 'done' ? (g.done ? 'Done' : 'Not yet') : `${fmtG(g.value, g.unit)}<small>${g.target != null ? (g.source === 'weight' ? (g.weight.phase === 'cut' ? 'cut to ' : 'build to ') : g.kind === 'best_low' ? 'goal ' : 'of ') + fmtG(g.target, g.unit) : ''}</small>`;
    const status = g.done ? `<span style="color:var(--volt)">Done</span>`
      : g.status === 'on track' ? `<span style="color:var(--volt)">On track</span>`
      : g.status === 'behind' ? `<span style="color:var(--orange)">Behind · ${fmtG(g.expected, g.unit)} by today</span>`
      : g.source ? '<span>Counts itself</span>' : '<span></span>';
    let act = '';
    if (live && !g.source && !g.done) {
      act = g.kind === 'count' && (!g.unit || g.unit === 'x') ? `<button class="nw-gbtn" data-g="plus" data-id="${esc(g.id)}" aria-label="Add one to ${esc(g.name)}">+1</button>`
        : g.kind === 'done' ? `<button class="nw-gbtn" data-g="done" data-id="${esc(g.id)}">Mark done</button>`
        : `<button class="nw-gbtn" data-g="open" data-id="${esc(g.id)}">Log</button>`;
    }
    return `<div class="nw-goal${g.done ? ' done' : ''}">
      <button class="nw-gmain" data-g="open" data-id="${esc(g.id)}"><span class="nm">${esc(g.name)}</span><span class="val">${val}</span></button>
      ${g.kind === 'done' ? '' : `<span class="nw-gbar"><i style="width:${pct}%"></i>${tick != null && !g.done ? `<b style="left:${tick}%"></b>` : ''}</span>`}
      <div class="nw-gfoot nw-mono">${status}${act}</div>
    </div>`;
  }
  function goalsBody() {
    const G = S.goals;
    if (!G || !G.goals || !G.goals.length) return `<div class="nw-card"><span class="nw-mute">No goals set yet. Ask Claude to add your goals for the year.</span></div>`;
    const daysTo = Math.round((Date.parse(`${G.year}-01-01`) - Date.parse(TODAY)) / 86400000);
    const counts = G.goals.filter(g => g.status === 'on track').length, behind = G.goals.filter(g => g.status === 'behind').length, doneN = G.goals.filter(g => g.done).length;
    let h = `<div class="nw-ghead"><span class="nw-big" style="font-size:64px">${G.year}</span><span class="nw-mono nw-mute">${daysTo > 0 ? `Starts Jan 1 · ${daysTo} day${daysTo === 1 ? '' : 's'} to go` : `${Math.round(G.share * 100)}% of the year gone`}</span></div>`;
    if (daysTo <= 0) h += `<div class="nw-tiles" style="grid-template-columns:repeat(3,minmax(0,1fr))"><span class="nw-tile" style="background:var(--volt)"><b>${counts}</b><span>On track</span></span><span class="nw-tile" style="background:var(--orange)"><b>${behind}</b><span>Behind</span></span><span class="nw-tile" style="background:var(--white)"><b>${doneN}</b><span>Done</span></span></div>`;
    else h += `<div class="nw-card"><span class="nw-mute" style="font-size:14px">Goals with “Counts itself” fill in from what you already do in the app. The rest get a +1 or Log button on Jan 1.</span></div>`;
    const cats = [...new Set(G.goals.map(g => g.cat))];
    cats.forEach(c => { h += `<div class="nw-sec"><span class="nw-mono" style="color:var(--volt)">${esc(c)}</span>${G.goals.filter(g => g.cat === c).map(goalRow).join('')}</div>`; });
    return h;
  }
  async function reloadGoals() { S.goals = await api.get('/api/goals?year=' + S.goals.year); }
  async function goalAct(act, id) {
    const g = S.goals.goals.find(x => x.id === id);
    if (!g) return;
    if (act === 'open') return goalSheet(g);
    await fetch('/api/goals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ goal_id: id, date: TODAY, value: 1 }) });
    await reloadGoals();
    const n = S.goals.goals.find(x => x.id === id);
    try { navigator.vibrate && navigator.vibrate(18); } catch (e) {}
    showToast(act === 'done' ? `${g.name} · done` : `${g.name} · ${fmtG(n.value, n.unit)} of ${fmtG(n.target, n.unit)}`, true);
    renderYou();
  }
  function goalSheet(g) {
    const manual = !g.source && goalLive();
    const unitLbl = { $: 'Amount ($)', sec: 'Time (m:ss)', mi: 'Miles', lbs: 'Pounds' }[g.unit] || 'How many';
    const ph = g.unit === 'sec' ? '7:30' : g.kind === 'count' ? '1' : '';
    const recent = g.recent.length ? `<span class="nw-mono nw-mute">Recent</span>` + g.recent.map(l => `<div class="nw-li"><span>${nice(l.date)} · ${g.kind === 'done' ? 'done' : fmtG(l.value, g.unit)}${l.note ? ` <span class="nw-mute">· ${esc(l.note)}</span>` : ''}</span><button type="button" data-del="${l.id}" aria-label="Delete this entry">✕</button></div>`).join('') : '';
    openSheet(`<span class="nw-mono" style="color:var(--volt)">${esc(g.cat)} · ${S.goals.year}</span><h2 id="nwSheetTitle">${esc(g.name)}</h2>
      <p class="nw-mute" style="margin:0">${g.kind === 'done' ? (g.done ? 'Done.' : 'Not done yet.') : `${fmtG(g.value, g.unit)}${g.target != null ? ' · goal ' + fmtG(g.target, g.unit) : ''}`}${g.source ? '<br>' + esc(sourceWhy(g)) : ''}</p>
      ${manual && g.kind !== 'done' ? `<div class="nw-field"><label for="nwGv">${unitLbl}</label><input id="nwGv" inputmode="decimal" placeholder="${ph}" autocomplete="off"></div>` : ''}
      ${manual ? `<div class="nw-field"><label for="nwGn">Note</label><input id="nwGn" placeholder="Optional" autocomplete="off"></div>` : ''}
      ${recent}
      ${manual ? foot(g.kind === 'done' ? 'Mark done' : 'Log it', null) : `<button class="nw-pill" type="submit">Close</button>`}`, async () => {
      if (!manual) return closeSheet();
      let v = 1;
      if (g.kind !== 'done') {
        const raw = $('nwGv').value.trim();
        v = g.unit === 'sec' && raw.includes(':') ? raw.split(':').reduce((t, x) => t * 60 + Number(x), 0) : Number(raw.replace(/[$,]/g, '') || (g.kind === 'count' ? 1 : NaN));
        if (!isFinite(v)) { $('nwGv').focus(); return; }
      }
      await fetch('/api/goals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ goal_id: g.id, date: TODAY, value: v, note: $('nwGn').value.trim() }) });
      await reloadGoals(); closeSheet(); renderYou();
      showToast(`${g.name} · logged`, true);
    });
    sheet.querySelectorAll('[data-del]').forEach(b => b.onclick = async () => { await api.del('/api/goals/' + b.dataset.del); await reloadGoals(); closeSheet(); renderYou(); showToast('Entry deleted', true); });
    setTimeout(() => { const f = $('nwGv'); if (f) f.focus(); }, 320);
  }
  async function nextQuote() {
    S.quoteSkip++;
    const r = await api.get(`/api/quote?date=${TODAY}&skip=${S.quoteSkip}`).catch(() => null);
    if (r && r.quote) { S.quote = r.quote; renderNow(); }
  }

  // ── YOU ──
  function renderYou() {
    const mount = $('youMount');
    if (!mount) return;
    const tabs = [['streaks', 'Streaks'], ['goals', 'Goals'], ['badges', 'Badges'], ['journal', 'Journal'], ['quorum', 'Quorum'], ['more', 'More']];
    let body = '';
    if (S.you === 'streaks') {
      const dots = (fn, c) => `<span class="nw-dots">${[...Array(14)].map((_, k) => { const d = addDays(TODAY, k - 13); const r = fn(d); return `<i class="${r === null ? 'off' : ''}" style="${r ? `background:${c}` : ''}"></i>`; }).join('')}</span>`;
      const hb = habits();
      const sets = { lift: new Set(typeof liftSessions !== 'undefined' ? [...liftSessions] : []), study: new Set((typeof studyRows !== 'undefined' ? studyRows : []).map(r => r.date)), back: new Set(typeof backEntries !== 'undefined' ? [...backEntries.keys()] : []) };
      const pd = S.food.reduce((a, r) => { a[r.date] = (a[r.date] || 0) + r.protein; return a; }, {});
      const cd = S.food.reduce((a, r) => { a[r.date] = (a[r.date] || 0) + r.calories; return a; }, {});
      const fn = { lift: d => (typeof isLiftDow === 'function' && !isLiftDow(dow(d)) ? null : sets.lift.has(d)), protein: d => (pd[d] || 0) >= NUT.protein, study: d => sets.study.has(d), back: d => sets.back.has(d), cal: d => cd[d] > 0 && cd[d] <= NUT.calories };
      body += `<div class="nw-sec"><span class="nw-mono nw-mute">Habits</span>` + hb.map(x => `<div class="nw-srow"><span class="nm">${esc(x.n)}</span><span class="n" style="color:${x.c || 'var(--white)'}">${x.cur}<small>best ${x.best}</small></span>${dots(fn[x.key], x.c || 'var(--white)')}</div>`).join('') + `</div>`;
      CONFIG.checklist.forEach(b => {
        const ts = TASKS.filter(t => t.b.id === b.id);
        body += `<div class="nw-sec"><span class="nw-mono" style="color:${b.color || 'var(--white)'}">${esc(b.name)}</span>` + ts.map(t => { const s = taskStreak(t), per = t.m.monthly ? ' mo' : t.m.weekly ? ' wk' : ''; return `<div class="nw-srow"><span class="nm">${esc(t.t)}</span><span class="n">${s.cur}<small>best ${s.best}${per}</small></span>${per ? '' : dots(d => applies(t, d) ? done(t.i, d) : null, b.color || 'var(--white)')}</div>`; }).join('') + `</div>`;
      });
    } else if (S.you === 'goals') {
      body += goalsBody();
    } else if (S.you === 'badges') {
      const bs = BADGES(), got = bs.filter(b => b.got), not = bs.filter(b => !b.got).sort((a, b) => (b.have / b.need) - (a.have / a.need));
      body += `<span class="nw-mono nw-mute">${got.length} of ${bs.length} unlocked</span><div class="nw-sec">${got.map(b => badgeCard(b)).join('')}</div><span class="nw-mono nw-mute">Up next</span><div class="nw-sec">${not.map(b => badgeCard(b)).join('')}</div>`;
    } else if (S.you === 'journal') {
      const kinds = [['all', 'All'], ['prayer', 'Prayer'], ['scripture', 'Scriptures'], ['fast', 'Fasting'], ['ministering', 'Ministering'], ['prompt', 'Notes']];
      body += `<div class="nw-chips">${kinds.map(([k, l]) => `<button aria-pressed="${S.jf === k}" data-jf="${k}">${l}</button>`).join('')}</div>`;
      const items = S.journal.filter(j => j.kind !== 'skip').map(j => ({ date: j.date, kind: j.kind, title: j.kind === 'prompt' ? short(j.task) : { prayer: 'Prayer', scripture: 'Scriptures', ministering: 'Ministering' }[j.kind] || j.kind, text: j.kind === 'scripture' ? (j.data.passages || []).map(p => p.ref + (p.learn ? ' — ' + p.learn : '')).join('\n') : j.kind === 'prompt' ? (j.data.answers || []).map(a => (j.data.answers.length > 1 ? a.q + ': ' : '') + a.a).join('\n') : [(j.data.items || []).join(' · '), (j.data.how || []).join(', '), j.data.note].filter(Boolean).join('\n') }))
        .concat(S.fasts.filter(f => f.ended_at).map(f => { const m = Math.round((new Date(f.ended_at) - new Date(f.started_at)) / 60000); return { date: iso(new Date(f.started_at)), kind: 'fast', title: 'Fast', text: `${f.intents.join(' · ') || 'No intent recorded'}${m > 0 ? ` · ${Math.floor(m / 60)}h ${m % 60}m` : ''}${f.note ? '\n' + f.note : ''}` }; }))
        .filter(x => S.jf === 'all' || x.kind === S.jf).sort((a, b) => b.date.localeCompare(a.date));
      let lastD = null;
      body += items.length ? items.map(x => { const hd = x.date !== lastD ? `<span class="nw-mono nw-mute" style="padding-top:6px">${x.date === TODAY ? 'Today' : nice(x.date)}</span>` : ''; lastD = x.date; return hd + `<div class="nw-card"><span class="nw-mono" style="color:var(--volt)">${esc(x.title)}</span><p>${esc(x.text)}</p></div>`; }).join('')
        : `<div class="nw-card"><span class="nw-mute">Nothing here yet. When you check off Prayer, Scriptures, Journaling or Ministering on the Now screen, what you write shows up here by day.</span></div>`;
    } else if (S.you === 'quorum') {
      const { c, recorded } = tally();
      const sun = nextDow(0), wed = nextDow(3);
      const plan = (ev('sunday', sun) || {}).data || {}, act = (ev('activity', wed) || {}).data || {};
      const pres = S.quorum.events.filter(e => e.kind === 'presidency')[0];
      const acts = openActions();
      body += `<div class="nw-card"><span class="nw-mono" style="color:var(--volt)">${sun === TODAY ? 'Today' : 'Next Sunday'} · ${nice(sun)}</span>
        <div class="nw-kv"><span>Conducting</span><span>${esc(plan.conducting || '—')}</span><span>Opening prayer</span><span>${esc(plan.opening || '—')}</span><span>Lesson</span><span>${esc([plan.lesson_by, plan.topic].filter(Boolean).join(' · ') || '—')}</span><span>Closing prayer</span><span>${esc(plan.closing || '—')}</span></div>
        <button class="nw-ghost" data-q="plan" data-date="${sun}">${plan.opening || plan.lesson_by ? 'Edit plan' : 'Plan assignments'}</button></div>
        <div class="nw-card"><span class="nw-mono" style="color:var(--volt)">${wed === TODAY ? 'Tonight' : 'Wednesday'} · ${nice(wed)}</span><p>${esc(act.title || 'No activity planned yet')}${(act.leads || []).length ? '\nIn charge: ' + act.leads.join(', ') : ''}</p>
        <button class="nw-ghost" data-q="activity" data-date="${wed}">${act.title ? 'Edit activity' : 'Plan activity'}</button></div>
        <div class="nw-card"><span class="nw-mono" style="color:var(--volt)">Presidency · monthly</span><p>${pres ? 'Last met ' + nice(pres.date) : 'No meeting recorded yet'}${acts.length ? '' : ''}</p>
        ${acts.map(a => `<div class="nw-li"><span>${esc(a.text)}${a.owner ? ` <span class="nw-mute">· ${esc(a.owner)}</span>` : ''}</span><button type="button" data-q="actdone" data-date="${a.date}" data-k="${a.k}" aria-label="Mark done">${svg('check', 16, 2.6)}</button></div>`).join('')}
        <button class="nw-ghost" data-q="presidency">Hold meeting</button></div>`;
      body += `<div class="nw-sec"><span class="nw-mono nw-mute">Who's done what · ${recorded} meetings recorded</span>${roster().length ? `<div class="nw-scroll"><table class="nw-table"><thead><tr><th>Deacon</th><th>Pray</th><th>Teach</th><th>Conduct</th><th>Came</th></tr></thead><tbody>` +
        roster().map(r => { const x = c[r.name]; return `<tr><td>${esc(r.name)}${r.role !== 'member' ? `<br><span class="nw-mute" style="font-size:11px">${esc(r.role)}</span>` : ''}</td><td class="num">${x.opening + x.closing}</td><td class="num">${x.lesson}</td><td class="num">${x.conducting}</td><td class="num">${recorded ? Math.round(x.there / recorded * 100) + '%' : '—'}</td></tr>`; }).join('') + `</tbody></table></div>` : ''}</div>`;
      const roles = ['president', '1st counselor', '2nd counselor', 'secretary', 'member'];
      body += `<div class="nw-sec"><span class="nw-mono nw-mute">Roster</span>${S.quorum.roster.filter(r => r.active).map(r => `<div class="nw-li"><span>${esc(r.name)}</span><select data-role="${r.id}" aria-label="Role for ${esc(r.name)}" style="background:var(--g1);color:var(--white);border:1px solid var(--g3);border-radius:10px;padding:6px">${roles.map(x => `<option${x === r.role ? ' selected' : ''}>${x}</option>`).join('')}</select><button type="button" data-q="remove" data-id="${r.id}" aria-label="Remove ${esc(r.name)}">✕</button></div>`).join('')}
        <div class="nw-addrow"><input id="nwRosterIn" placeholder="Add a deacon (first name)" autocomplete="off" style="background:var(--ink);color:var(--white);border:1.5px solid var(--g3);border-radius:16px;padding:12px;font:16px var(--body)"><button type="button" class="nw-addbtn" data-q="add" aria-label="Add deacon">+</button></div></div>`;
      const past = S.quorum.events.filter(e => e.date < TODAY).slice(0, 12);
      if (past.length) body += `<div class="nw-sec"><span class="nw-mono nw-mute">History</span>${past.map(e => `<button class="nw-card" style="border:none;text-align:left;color:var(--white)" data-q="${e.kind === 'sunday' ? 'record' : e.kind}" data-date="${e.date}"><span class="nw-mono" style="color:var(--g6)">${nice(e.date)} · ${e.kind === 'sunday' ? 'Quorum meeting' : e.kind === 'activity' ? 'Activity' : 'Presidency'}</span><p>${esc(e.kind === 'sunday' ? [e.data.topic, e.data.lesson_by && 'Taught by ' + e.data.lesson_by, (e.data.attendance || []).length && e.data.attendance.length + ' came'].filter(Boolean).join(' · ') : e.kind === 'activity' ? e.data.title || '' : (e.data.notes || '').slice(0, 120))}</p></button>`).join('')}</div>`;
    } else {
      body += `<div class="nw-sec">${[['today', 'Full daily checklist'], ['goals', 'Goals'], ['365', '365 tracker']].map(([p, l]) => `<button class="nw-ghost" data-act="page" data-page="${p}" style="text-align:left;height:56px">${l}</button>`).join('')}
        <button class="nw-ghost" data-more="history" style="text-align:left;height:56px">Checklist history</button></div>`;
    }
    mount.innerHTML = `<h1 class="nw-h1">You</h1><div class="nw-seg" role="group" aria-label="Section">${tabs.map(([k, l]) => `<button aria-pressed="${S.you === k}" data-you="${k}">${l}</button>`).join('')}</div>${body}`;
    mount.querySelectorAll('[data-you]').forEach(b => b.onclick = () => { S.you = b.dataset.you; renderYou(); });
    mount.querySelectorAll('[data-g]').forEach(b => b.onclick = () => goalAct(b.dataset.g, b.dataset.id));
    mount.querySelectorAll('[data-jf]').forEach(b => b.onclick = () => { S.jf = b.dataset.jf; renderYou(); });
    mount.querySelectorAll('[data-more]').forEach(b => b.onclick = () => { if (typeof openHistory === 'function') openHistory(); });
    mount.querySelectorAll('[data-role]').forEach(s => s.onchange = async () => { const r = S.quorum.roster.find(x => x.id === Number(s.dataset.role)); r.role = s.value; await api.post('/api/quorum', { roster: { ...r, active: true } }); renderYou(); });
    mount.querySelectorAll('[data-q]').forEach(b => b.onclick = async () => {
      const q = b.dataset.q, d = b.dataset.date;
      if (q === 'plan') quorumSheet(null, d, true);
      else if (q === 'record') quorumSheet(null, d, false);
      else if (q === 'activity') activitySheet(null, d);
      else if (q === 'presidency') presidencySheet(null, d || TODAY);
      else if (q === 'add') { const v = $('nwRosterIn').value.trim(); if (v) { await addMember(v); renderYou(); } }
      else if (q === 'remove') { const r = S.quorum.roster.find(x => x.id === Number(b.dataset.id)); r.active = 0; await api.post('/api/quorum', { roster: { ...r, active: false } }); renderYou(); }
      else if (q === 'actdone') { const e = ev('presidency', d); e.data.actions[Number(b.dataset.k)].done = true; await saveEvent('presidency', d, e.data); renderYou(); }
    });
    const ri = $('nwRosterIn');
    if (ri) ri.addEventListener('keydown', async e => { if (e.key === 'Enter') { e.preventDefault(); const v = ri.value.trim(); if (v) { await addMember(v); renderYou(); } } });
  }

  // ── boot ──
  async function boot() {
    try { await load(); } catch (e) { console.error('Now screen load failed', e); }
    renderNow();
    if (ls.get('nwTimer', null)) showTimer();
    // The rest of the app loads its data in parallel; redraw once streak sources (lifts, study, back) are in
    setTimeout(() => { streakCache = null; renderNow(); checkBadges(); }, 2500);
    setInterval(() => { if ($('pg-now').classList.contains('active') && !(sheet && sheet.classList.contains('show'))) renderNow(); }, 60000);
    document.addEventListener('visibilitychange', async () => { if (document.visibilityState === 'visible') { await load(); renderNow(); } });
  }
  boot();
})();
