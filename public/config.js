const CONFIG = {
  name: 'Blake',
  title: 'Blake // Life OS',
  quote: "It's not about time — it's about <em>how many days you execute.</em>",
  trainTitle: 'Train <em>Hard.</em>',
  trainSub: 'Swim M–F · Lift 4x · PT daily · Walk 30 daily',
  trackTitle: 'Body <em>Data.</em>',
  trackSub: '// Weight',
  goalsTitle: 'My <em>Goals.</em>',
  goalsSub: '// 2026 · Tap to mark complete',

  // Two phases from `since`: cut to `goal`, then (after a weigh-in at or under it) build back up to `then` with muscle
  weight: { start: 185, goal: 170, then: 175, since: '2026-12-01', placeholder: '178' },

  // Checklist history is stored by position (task_index across all blocks), so reordering tasks
  // needs a migration that remaps past days (see migrate-v6-reorder.sql).
  checklist: [
    { id:'cl-move', icon:'ph-barbell', name:'Movement', time:'5:30–7:15', start:'05:30', end:'07:15', color:'#FF5A1F', tasks:[
      'Wake up · water · light lamp','Drive to pool · spiritual podcast (5:40)','Swim 30 min (weekdays)','Lift ~30 min (Mon · Tue · Thu · Fri)','PT block — daily, after the swim','Super protein shake · Vitamins'
    ]},
    { id:'cl-morning', icon:'ph-sun', name:'Sacred Morning', time:'7:15–8:00', start:'07:15', end:'08:00', color:'#D4FF3A', tasks:[
      'Prayer','Scriptures','Journaling / reflection','Plan day · Calendar · Top 3','Duolingo','Make bed · Kids to school'
    ]},
    { id:'cl-work', icon:'ph-briefcase', name:'Deep Work', time:'9:30–4:30', start:'09:30', end:'16:30', color:'#3DF5FF', tasks:[
      'Morning deep work block','Harvard study — 30 min','Afternoon work block'
    ]},
    { id:'cl-eve', icon:'ph-house', name:'Family + Recovery', time:'5:00–9:30', start:'17:00', end:'21:30', color:'#FF4FD8', tasks:[
      'Dinner — protein + veggie','Family time','Walk 30 min','Kids bedtime + prayers','Super protein shake','Reflection + tomorrow prep','Jamie time · Sleep by 9:30'
    ]},
    // Church tasks only show on their days (taskMeta.days) or once a month (taskMeta.monthly).
    // New tasks go at the END of the checklist: history is stored by position.
    { id:'cl-church', icon:'ph-church', name:'Church + Service', time:'Sun · Wed · monthly', start:'00:00', end:'23:59', color:'#FFFFFF', tasks:[
      'Deacons quorum meeting','Prep youth activity','Youth activity','Ministering','Deacons presidency meeting'
    ]},
    // Weekly and monthly rhythms (taskMeta.weekly / monthly); daily ones show with another block via taskMeta.with
    { id:'cl-rhythm', icon:'ph-calendar-check', name:'Week + Month', time:'weekly · monthly', start:'00:00', end:'23:59', color:'#3DF5FF', tasks:[
      'Scriptures with kids','Family home evening','Weekly planning · budget · meal plan','Date night with Jamie','Temple','See extended family'
    ]}
  ],

  // Per-task behavior, keyed by the task text above (rename a task here too).
  //   days: [0-6] weekdays it applies (0 = Sun); weekly: once per week (Sun–Sat); monthly: once per calendar month
  //   with: block id to show it alongside on the Now screen (its own block's window otherwise)
  //   at: 'HH:MM' own start time (or [{until:'YYYY-MM-DD', at}, {at}] when it changes)
  //   prompts: questions asked when checked off; list: 'prayer' | 'ministering' quick-add list; scripture: true
  //   start: what the Start button does — 'workout' (today's lift), 'pt', or a timer {timer:'study'|'swim'|'walk', subject}
  //   sheet: a custom record sheet — 'quorum' | 'activity' | 'presidency'
  taskMeta: {
    'Swim 30 min (weekdays)': { days:[1,2,3,4,5], start:{ timer:'swim' } },
    'Lift ~30 min (Mon · Tue · Thu · Fri)': { days:[1,2,4,5], start:'workout' },
    'PT block — daily, after the swim': { start:'pt' },
    'Drive to pool · spiritual podcast (5:40)': { days:[1,2,3,4,5], prompts:[{ q:'What did you listen to?', ph:'Talk or episode', short:true }] },
    'Prayer': { list:'prayer' },
    'Scriptures': { scripture:true },
    'Journaling / reflection': { prompts:[{ q:'Journal', ph:'How are you, really?', tall:true }] },
    'Plan day · Calendar · Top 3': { prompts:[{ q:'Top 1', short:true }, { q:'Top 2', short:true }, { q:'Top 3', short:true }] },
    'Duolingo': { start:{ timer:'study', subject:'Duolingo' } },
    'Harvard study — 30 min': { start:{ timer:'study', subject:'Harvard' } },
    'Walk 30 min': { start:{ timer:'walk' } },
    'Reflection + tomorrow prep': { prompts:[{ q:'What went well?' }, { q:'What will you adjust tomorrow?' }] },
    'Deacons quorum meeting': { days:[0], at:[{ until:'2026-12-31', at:'14:30' }, { at:'10:00' }], sheet:'quorum' },
    'Prep youth activity': { days:[3], at:'12:00', sheet:'activity' },
    'Youth activity': { days:[3], at:'19:00', sheet:'activity' },
    'Ministering': { monthly:true, list:'ministering' },
    'Deacons presidency meeting': { monthly:true, sheet:'presidency' },
    'Scriptures with kids': { with:'cl-eve' },
    'Family home evening': { days:[1], with:'cl-eve' },
    'Weekly planning · budget · meal plan': { weekly:true },
    'Date night with Jamie': { weekly:true },
    'Temple': { weekly:true },
    'See extended family': { monthly:true }
  },

  wins: [
    'Out the door by 5:40',
    'Swam + Lifted',
    'Ate clean — ~1800 cal',
    'Walk done — 30 min'
  ],

  // Program v3 (Dec 2026): 4-day lift cycle + a daily PT block. Swim every weekday, walk 30 min every day.
  // Lifts are supersets (A1/A2 = alternate, rest 60–90s after each pair), ~30 min after the swim.
  // Progression: weight moves use double progression — hit the top of `range` on every set and the
  // app suggests the next weight up (`step` lbs for dumbbells, next bell for kettlebells).
  // Reps/time moves: beat last session by 1 rep / 5 sec. `ex` keys into EXERCISES (exercises.js).
  // `start` = first-session weight, set ~85% of the old-program PR so the restart isn't a ramp spike
  // (fast ramps after time off are the documented flare trigger). `old` = that PR, for reference.
  // Back rules baked in: supported or half-kneeling pressing, chest-supported rows, single-leg lower body
  // instead of heavy bilateral hinges, no loaded spinal flexion, nothing that arches the low back under load.
  workoutCycle: ['push','pull','legs','upper'],
  // Daily blocks show as their own tab, never advance the lift cycle and never count as a lift session.
  dailyBlocks: ['pt'],
  // Weekday plan (0 = Sun). 'weights' = next day in the cycle, so a missed day just slides.
  // Wed is swim + PT + walk only — the mid-week recovery day. Sat = walk (or run/walk), Sun = rest + walk.
  workoutSchedule: { 0:'pt', 1:'weights', 2:'weights', 3:'pt', 4:'weights', 5:'weights', 6:'pt' },
  workoutDays: {
    push: { name:'Push', exercises:[
      { ex:'db-bench', group:'A1', target:'3 × 6–10', sets:3, inputs:'weight', range:[6,10], step:5, start:60, old:'70×9' },
      { ex:'band-face-pull', group:'A2', target:'3 × 15–20', sets:3, inputs:'reps' },
      { ex:'hk-press', group:'B1', target:'3 × 8–12/side', sets:3, inputs:'weight', range:[8,12], step:5, start:30, old:'40×8 (two-arm)' },
      { ex:'pushups', group:'B2', target:'2 × AMRAP (stop 1–2 short)', sets:2, inputs:'reps' },
      { ex:'tate-press', group:'C1', target:'2 × 10–15', sets:2, inputs:'weight', range:[10,15], step:5, start:20 },
      { ex:'lateral-raise', group:'C2', target:'2 × 12–20', sets:2, inputs:'weight', range:[12,20], step:5, start:15, old:'20×6' }
    ]},
    pull: { name:'Pull', exercises:[
      { ex:'pullups', group:'A1', target:'3 × AMRAP (stop 1 short)', sets:3, inputs:'reps' },
      { ex:'prone-rear-delt', group:'A2', target:'3 × 12–15', sets:3, inputs:'weight', range:[12,15], step:5, start:10 },
      { ex:'cs-row', group:'B1', target:'3 × 8–12', sets:3, inputs:'weight', range:[8,12], step:5, start:45, old:'65×7 (DB row)' },
      { ex:'zottman-curl', group:'B2', target:'3 × 8–12', sets:3, inputs:'weight', range:[8,12], step:5, start:20, old:'36×8 (curl)' },
      { ex:'db-pullover', group:'C1', target:'2 × 10–15', sets:2, inputs:'weight', range:[10,15], step:5, start:30 },
      { ex:'hammer-curl', group:'C2', target:'2 × 10–15', sets:2, inputs:'weight', range:[10,15], step:5, start:25 }
    ]},
    legs: { name:'Legs', exercises:[
      { ex:'goblet-squat', group:'A1', target:'3 × 8–12', sets:3, inputs:'weight', range:[8,12], kb:true, start:50, old:'60×9' },
      { ex:'sl-calf-raise', group:'A2', target:'3 × 10–15/side', sets:3, inputs:'weight', range:[10,15], step:5, start:20 },
      { ex:'split-squat', group:'B1', target:'3 × 8–10/side', sets:3, inputs:'weight', range:[8,10], step:5, start:20 },
      { ex:'hip-thrust', group:'B2', target:'3 × 10–15', sets:3, inputs:'weight', range:[10,15], step:5, start:50 },
      { ex:'sl-rdl', group:'C1', target:'2 × 8–10/side', sets:2, inputs:'weight', range:[8,10], step:5, start:25, old:'45×7 (two-leg RDL)' },
      { ex:'suitcase-carry', group:'C2', target:'2 × 30–40 sec/side', sets:2, inputs:'carry', kb:true, start:45 }
    ]},
    upper: { name:'Upper', exercises:[
      { ex:'chinups', group:'A1', target:'3 × AMRAP (stop 1 short)', sets:3, inputs:'reps' },
      { ex:'floor-press', group:'A2', target:'3 × 8–12', sets:3, inputs:'weight', range:[8,12], step:5, start:55 },
      { ex:'landmine-press', group:'B1', target:'3 × 8–12/side', sets:3, inputs:'weight', range:[8,12], step:5, start:10 },
      { ex:'band-pull-apart', group:'B2', target:'3 × 20–30', sets:3, inputs:'reps' },
      { ex:'farmer-carry', group:'C1', target:'2 × 40 sec', sets:2, inputs:'carry', start:55, old:'70' },
      { ex:'bear-crawl', group:'C2', target:'2 × 30–45 sec', sets:2, inputs:'time' }
    ]},
    // Daily PT: ~12 min. After the swim (or the lift), never before — discs are most loaded in the first hour awake.
    // Short on time? The Essentials alone (~6 min) keep the streak. Everything here is low-load: daily is the right dose.
    pt: { name:'PT', daily:true, exercises:[
      { ex:'nerve-slider', target:'2 × 10/side — slide, never stretch', sets:0, inputs:'none', label:'Essentials · ~6 min' },
      { ex:'pt-dead-bugs', target:'2 × 10', sets:2, inputs:'reps', label:'Essentials · ~6 min' },
      { ex:'bird-dog', target:'2 × 6/side · 10s hold', sets:2, inputs:'reps', label:'Essentials · ~6 min' },
      { ex:'side-plank-clams', target:'2 × 10/side', sets:2, inputs:'reps', label:'Essentials · ~6 min' },
      { ex:'dead-hang', target:'1–2 × max (goal: 2:00)', sets:2, inputs:'time', label:'Essentials · ~6 min' },
      { ex:'sl-glute-bridge', target:'2 × 10/side', sets:2, inputs:'reps', label:'Full block · +6 min' },
      { ex:'anti-rotation-press', target:'2 × 30–45 sec/side', sets:2, inputs:'time', label:'Full block · +6 min' },
      { ex:'mcgill-curl-up', target:'1 × 5 (10s holds)', sets:1, inputs:'reps', label:'Full block · +6 min' },
      { ex:'plank', target:'1 × max (goal: 5:00)', sets:1, inputs:'time', label:'Full block · +6 min' },
      { ex:'prone-press-ups', target:'10 reps — skip if anything travels down a leg', sets:0, inputs:'none', label:'Full block · +6 min' }
    ]}
  },

  // Food: daily targets for the Fuel page
  nutrition: { calories:1800, protein:160 },

  metrics: [
    { id:'metricLiftStreak', label:'// Lift Streak', defaultVal:'— <span class="unit">days</span>', sub:'weekdays only', bar:true, barId:'liftStreakBar' },
    { id:'metricSwimStreak', label:'// Swim Streak', defaultVal:'— <span class="unit">days</span>', sub:'weekdays only', bar:true, barId:'swimStreakBar' },
    { id:'metricFuel', label:'// Fuel Today', defaultVal:'0 <span class="unit">cal</span>', sub:'<span id="metricFuelSub">0g protein</span>', bar:true, barId:'fuelBar' },
    { id:'metricWeight', label:'// Weight', defaultVal:'--- <span class="unit">lbs</span>', sub:'<span id="metricWeightProgress">—</span> · Target: <span class="tgt">170</span>', bar:true, barId:'weightBar' },
    { id:'metricBodyFat', label:'// Body Fat', defaultVal:'~20 <span class="unit">%</span>', sub:'Target: 11–12%', bar:false },
    { id:'metricPulse', label:'// Pulse ARR', defaultVal:'1.17 <span class="unit">M</span>', sub:'$4–5M exit', bar:false },
    { id:'metricDays', label:'// Days in 2026', defaultVal:'0', sub:'executing your system', bar:true, barId:'daysBar' }
  ],

  goals: [
    { icon:'ph-barbell', name:'Physical', items:['Back 100% healed','Six pack — cut to 170, build to 175','Basketball by July','Swim 3x a week all year','Run/walk 300 miles','Lift 3x a week from Week 3'] },
    { icon:'ph-chart-line-up', name:'Business — Pulse', items:['Grow ARR to $1.4M+','Launch /behavioral-health page','Speak at NatCon or MHCA','3x growth rate to $400–600K/yr','Own BH niche at a 9/10'] },
    { icon:'ph-graduation-cap', name:'Intellectual', items:['Harvard Masters — stay on track','Nation of Startups — progress','Shusaun — progress','Duolingo — daily streak'] },
    { icon:'ph-star', name:'Spiritual', items:['Daily scripture study','Temple worker progress','Daily prayer — morning + night'] },
    { icon:'ph-users-three', name:'Family', items:['Family states trip — new states','Weekly date night with Jamie','Bronson — mission prep','Brisbane — her goals this year'] }
  ],

  tenYearVision: [
    '$200K salary','Harvard Masters Degree','Pulse: $5M ARR · $50M valuation',
    'Sell Pulse · $10M net · $250K/yr','All 50 states as a family','Visit 10 countries',
    'Olympics: 2028, 2032, 2034','Nation of Startups published','Shusaun published',
    'Temple worker','Bronson on a mission','Amazing house for Marc & Toni',
    'Raineys financial security','Board seat / advisory role','Home remodel complete'
  ],

  quickAddActions: [
    { mode:'qa-food', icon:'ph-fork-knife', label:'Food' },
    { mode:'qa-back', icon:'ph-heartbeat', label:'Back' },
    { mode:'qa-weight', icon:'ph-scales', label:'Weight' },
    { mode:'qa-swim', icon:'ph-waves', label:'Swim Note' }
  ],

  showSwim: true,

  navTabs: [
    { page:'now', icon:'ph-lightning', label:'Now' },
    { page:'lift', icon:'ph-barbell', label:'Train' },
    { page:'fuel', icon:'ph-fork-knife', label:'Fuel' },
    { page:'track', icon:'ph-chart-bar', label:'Track' },
    { page:'you', icon:'ph-user', label:'You' }
  ]
};

// Lets Pages Functions (the Claude connector) read the program: they import this file for its side effect.
globalThis.CONFIG = CONFIG;
