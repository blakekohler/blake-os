const CONFIG = {
  name: 'Blake',
  title: 'Blake // Life OS',
  quote: "It's not about time — it's about <em>how many days you execute.</em>",
  trainTitle: 'Train <em>Hard.</em>',
  trainSub: 'Lift + Swim · 5x/week',
  trackTitle: 'Body <em>Data.</em>',
  trackSub: '// Weight',
  goalsTitle: 'My <em>Goals.</em>',
  goalsSub: '// 2026 · Tap to mark complete',

  weight: { start: 185, goal: 163, placeholder: '177' },

  checklist: [
    { id:'cl-morning', icon:'ph-sun', name:'Sacred Morning', time:'5:00–5:45', tasks:[
      'Wake up · water · light lamp','Prayer','Scriptures','Journaling / reflection','Plan day · Calendar · Top 3','Duolingo'
    ]},
    { id:'cl-move', icon:'ph-barbell', name:'Movement', time:'7:00–8:30', tasks:[
      'Drive to pool · spiritual podcast','Lift 25–35 min','Deadhangs','Swim 20–30 min','Super protein shake · Vitamins','Make bed · Kids to school'
    ]},
    { id:'cl-work', icon:'ph-briefcase', name:'Deep Work', time:'9:30–4:30', tasks:[
      'Morning deep work block','Harvard study — 30 min','Afternoon work block'
    ]},
    { id:'cl-eve', icon:'ph-house', name:'Family + Recovery', time:'5:00–9:30', tasks:[
      'Dinner — protein + veggie','Family time','Walk 1.75 miles','Kids bedtime + prayers','Super protein shake','Reflection + tomorrow prep','Jamie time · Sleep by 9:30'
    ]}
  ],

  wins: [
    '5am · out the door by 5:45',
    'Swam + Lifted',
    'Ate clean — ~1800 cal',
    'Walk done — 1.75 miles'
  ],

  // Program v2 (Dec 2026): supersets (A1/A2 = alternate, rest 60–90s after each pair), ~30 min.
  // Progression: weight moves use double progression — hit the top of `range` on every set and the
  // app suggests the next weight up (`step` lbs for dumbbells, next bell for kettlebells).
  // Reps/time moves: beat last session by 1 rep / 5 sec. `ex` keys into EXERCISES (exercises.js).
  workoutCycle: ['push','pull','legs'],
  workoutDays: {
    push: { name:'Push', exercises:[
      { ex:'db-bench', group:'A1', target:'3 × 8–12', sets:3, inputs:'weight', range:[8,12], step:5 },
      { ex:'dead-bug', group:'A2', target:'3 × 8/side', sets:3, inputs:'reps' },
      { ex:'one-arm-press', group:'B1', target:'3 × 8–12/side', sets:3, inputs:'weight', range:[8,12], step:5 },
      { ex:'lateral-raise', group:'B2', target:'3 × 12–20', sets:3, inputs:'weight', range:[12,20], step:5 },
      { ex:'pushups', group:'C1', target:'2 × AMRAP (stop 1–2 short)', sets:2, inputs:'reps' },
      { ex:'lying-tri-ext', group:'C2', target:'2 × 10–15', sets:2, inputs:'weight', range:[10,15], step:5 },
      { ex:'prone-press-ups', target:'10 reps', sets:0, inputs:'none', label:'PT Work' },
      { ex:'anti-rotation-press', target:'30–60 sec hold/side', sets:2, inputs:'time', label:'PT Work' }
    ]},
    pull: { name:'Pull', exercises:[
      { ex:'pullups', group:'A1', target:'3 × AMRAP (band if <5)', sets:3, inputs:'reps' },
      { ex:'band-pull-apart', group:'A2', target:'3 × 15–20', sets:3, inputs:'reps' },
      { ex:'cs-row', group:'B1', target:'3 × 8–12', sets:3, inputs:'weight', range:[8,12], step:5 },
      { ex:'hammer-curl', group:'B2', target:'3 × 10–15', sets:3, inputs:'weight', range:[10,15], step:5 },
      { ex:'dead-hang', group:'C1', target:'2 × max time', sets:2, inputs:'time' },
      { ex:'bird-dog', group:'C2', target:'2 × 6/side · 10s hold', sets:2, inputs:'reps' },
      { ex:'pt-dead-bugs', target:'2 × 10', sets:2, inputs:'reps', label:'PT Work' },
      { ex:'side-plank-clams', target:'2 × 10', sets:2, inputs:'reps', label:'PT Work' }
    ]},
    legs: { name:'Legs+Core', exercises:[
      { ex:'goblet-squat', group:'A1', target:'3 × 8–12', sets:3, inputs:'weight', range:[8,12], kb:true },
      { ex:'sl-glute-bridge', group:'A2', target:'3 × 10–12/side', sets:3, inputs:'reps' },
      { ex:'rdl', group:'B1', target:'3 × 8–12', sets:3, inputs:'weight', range:[8,12], step:5 },
      { ex:'mcgill-curl-up', group:'B2', target:'3 × 5 (10s holds)', sets:3, inputs:'reps' },
      { ex:'reverse-lunge', group:'C1', target:'2 × 8–10/side', sets:2, inputs:'weight', range:[8,10], step:5 },
      { ex:'calf-raise', group:'C2', target:'2 × 12–20', sets:2, inputs:'weight', range:[12,20], step:5 },
      { ex:'suitcase-carry', group:'D', target:'2 × 30–40 sec/side', sets:2, inputs:'carry', kb:true }
    ]}
  },

  // Food: daily targets for the Fuel page
  nutrition: { calories:1800, protein:160 },

  metrics: [
    { id:'metricLiftStreak', label:'// Lift Streak', defaultVal:'— <span class="unit">days</span>', sub:'weekdays only', bar:true, barId:'liftStreakBar' },
    { id:'metricSwimStreak', label:'// Swim Streak', defaultVal:'— <span class="unit">days</span>', sub:'weekdays only', bar:true, barId:'swimStreakBar' },
    { id:'metricFuel', label:'// Fuel Today', defaultVal:'0 <span class="unit">cal</span>', sub:'<span id="metricFuelSub">0g protein</span>', bar:true, barId:'fuelBar' },
    { id:'metricWeight', label:'// Weight', defaultVal:'--- <span class="unit">lbs</span>', sub:'<span id="metricWeightProgress">—</span> · Target: <span class="tgt">163</span>', bar:true, barId:'weightBar' },
    { id:'metricBodyFat', label:'// Body Fat', defaultVal:'~20 <span class="unit">%</span>', sub:'Target: 11–12%', bar:false },
    { id:'metricPulse', label:'// Pulse ARR', defaultVal:'1.17 <span class="unit">M</span>', sub:'$4–5M exit', bar:false },
    { id:'metricDays', label:'// Days in 2026', defaultVal:'0', sub:'executing your system', bar:true, barId:'daysBar' }
  ],

  goals: [
    { icon:'ph-barbell', name:'Physical', items:['Back 100% healed','Six pack — reach 163 lbs','Basketball by July','Swim 3x a week all year','Run/walk 300 miles','Lift 3x a week from Week 3'] },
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
    { page:'today', icon:'ph-lightning', label:'Today' },
    { page:'lift', icon:'ph-barbell', label:'Train' },
    { page:'fuel', icon:'ph-fork-knife', label:'Fuel' },
    { page:'track', icon:'ph-chart-bar', label:'Track' },
    { page:'goals', icon:'ph-target', label:'Goals' },
    { page:'365', icon:'ph-calendar-check', label:'365' }
  ]
};

// Lets Pages Functions (the Claude connector) read the program: they import this file for its side effect.
globalThis.CONFIG = CONFIG;
