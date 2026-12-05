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

  workoutCycle: ['push','pull','legs'],
  workoutDays: {
    push: { name:'Push', exercises:[
      { name:'DB Flat Bench Press', target:'3×10', prType:'weight', sets:3, inputs:'weight' },
      { name:'DB Shoulder Press', target:'2–3×10', prType:'weight', sets:3, inputs:'weight' },
      { name:'Pushups', target:'2 sets · 8–15 reps', prType:'reps', sets:2, inputs:'reps' },
      { name:'Lateral Raises', target:'2–3×12–15', prType:'weight', sets:3, inputs:'weight' },
      { name:'Tricep Pushdowns', target:'2–3×12', prType:'weight', sets:3, inputs:'weight' },
      { name:'Prone Press Ups', target:'10 reps', prType:'none', sets:0, inputs:'none', label:'PT Work' },
      { name:'Anti-Rotation Press', target:'30–60 sec hold', prType:'time', sets:1, inputs:'time', label:'PT Work' }
    ]},
    pull: { name:'Pull', exercises:[
      { name:'Pull-ups', target:'3 sets · max reps', prType:'reps', sets:3, inputs:'reps' },
      { name:'DB Rows', target:'3×10', prType:'weight', sets:3, inputs:'weight' },
      { name:'DB Curls', target:'2–3×10–12', prType:'weight', sets:3, inputs:'weight' },
      { name:'Band Pull-Aparts', target:'2×15', prType:'reps', sets:2, inputs:'reps' },
      { name:'Dead Bugs', target:'2×10', prType:'reps', sets:2, inputs:'reps', label:'PT Work' },
      { name:'Side Plank Clams', target:'2×10', prType:'reps', sets:2, inputs:'reps', label:'PT Work' }
    ]},
    legs: { name:'Legs+Core', exercises:[
      { name:'KB Goblet Squat', target:'3×10', prType:'weight', sets:3, inputs:'weight' },
      { name:'KB Romanian Deadlift', target:'2–3×10', prType:'weight', sets:3, inputs:'weight' },
      { name:'Single Leg Bridge', target:'2×10', prType:'reps', sets:2, inputs:'reps' },
      { name:'Plank w/ Hip Extension', target:'2×10', prType:'reps', sets:2, inputs:'reps' },
      { name:'KB Farmer Carry', target:'OPTIONAL · 30–60 sec × 2', prType:'weight', sets:2, inputs:'weight' }
    ]}
  },

  metrics: [
    { id:'metricLiftStreak', label:'// Lift Streak', defaultVal:'— <span class="unit">days</span>', sub:'weekdays only', bar:true, barId:'liftStreakBar' },
    { id:'metricSwimStreak', label:'// Swim Streak', defaultVal:'— <span class="unit">days</span>', sub:'weekdays only', bar:true, barId:'swimStreakBar' },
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
    { mode:'qa-weight', icon:'ph-scales', label:'Weight' },
    { mode:'qa-swim', icon:'ph-waves', label:'Swim Note' }
  ],

  showSwim: true,

  navTabs: [
    { page:'today', icon:'ph-lightning', label:'Today' },
    { page:'lift', icon:'ph-barbell', label:'Train' },
    { page:'track', icon:'ph-chart-bar', label:'Track' },
    { page:'goals', icon:'ph-target', label:'Goals' },
    { page:'365', icon:'ph-calendar-check', label:'365' }
  ]
};
