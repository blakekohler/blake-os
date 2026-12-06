// Exercise how-to library. Photos: free-exercise-db (public domain, github.com/yuhonas/free-exercise-db).
// img: number of photos at /img/exercises/<id>-<n>.jpg (0 = text only).
const EXERCISES = {
  'db-bench': {
    name: 'DB Bench Press', img: 2,
    steps: [
      'Sit on the end of a flat bench with a dumbbell on each knee. Lie back and kick the bells up to your chest one knee at a time.',
      'Feet flat, shoulder blades pinched together and down, slight natural arch. Bells over your chest, palms toward your feet.',
      'Lower slowly (2–3 sec) until the bells are level with your chest, elbows about 45° from your body, not flared straight out.',
      'Press up and slightly in until your arms are straight over your shoulders. Do not clank the bells together.'
    ],
    cues: ['Shoulder blades stay pinned the whole set', 'Elbows ~45°, not a T', 'Slow down, strong up'],
    back: 'Keep your glutes on the bench and feet planted. To finish the set, bring the bells to your chest and sit up using your knees, not by crunching up with the weights.'
  },
  'dead-bug': {
    name: 'Dead Bug', img: 2,
    steps: [
      'Lie on your back, arms straight up toward the ceiling, hips and knees bent to 90°.',
      'Flatten your low back into the floor. Breathe out hard to lock your ribs down.',
      'Slowly reach one arm overhead and straighten the opposite leg toward the floor, stopping before your back lifts.',
      'Return and switch sides. That is one rep per side.'
    ],
    cues: ['Low back glued to the floor', 'Exhale as you reach', 'Slow — 3 seconds out'],
    back: 'Core-stability staple for disc and low-back issues. Only reach as far as you can without your back arching.'
  },
  'one-arm-press': {
    name: '1-Arm DB Shoulder Press', img: 2,
    steps: [
      'Stand tall (or half-kneel) holding one dumbbell at shoulder height, palm facing forward or in.',
      'Squeeze your glutes and brace your abs like you are about to be punched. Free hand on your hip or out to the side.',
      'Press straight up until your arm is locked out next to your ear, without leaning away from the weight.',
      'Lower under control back to your shoulder. Finish all reps, then switch arms.'
    ],
    cues: ['Glutes + abs tight', 'Do not lean or arch', 'Bicep to ear at the top'],
    back: 'One arm at a time puts much less load through your spine than pressing two heavy bells, and it trains your core to resist side-bending.'
  },
  'lateral-raise': {
    name: 'Lateral Raise', img: 2,
    steps: [
      'Stand with a light dumbbell in each hand at your sides, slight bend in the elbows.',
      'Lean very slightly forward and raise the bells out to the sides, leading with your elbows.',
      'Stop at shoulder height, pinkies roughly level with thumbs.',
      'Lower slowly — do not let them drop.'
    ],
    cues: ['Lead with the elbows', 'Stop at shoulder height', 'No swinging — go lighter'],
    back: 'If you have to swing or lean back to lift it, the weight is too heavy.'
  },
  'pushups': {
    name: 'Push-ups', img: 2,
    steps: [
      'Hands slightly wider than your shoulders, body in one straight line from head to heels.',
      'Squeeze your glutes and brace your abs.',
      'Lower until your chest is a fist-height off the floor, elbows about 45° from your body.',
      'Push the floor away until your arms are straight. Stop each set 1–2 reps before failure.'
    ],
    cues: ['Plank with arms', 'Glutes tight — hips do not sag', 'Chest leads, not the chin'],
    back: 'Sagging hips arch the low back. If your form breaks, put your hands up on a bench and log the reps anyway.'
  },
  'lying-tri-ext': {
    name: 'Lying DB Tricep Extension', img: 2,
    steps: [
      'Lie on a flat bench holding a dumbbell in each hand, arms straight over your shoulders, palms facing each other.',
      'Keep your upper arms still and bend at the elbows, lowering the bells beside your head.',
      'Go down until you feel a stretch in the back of your arms.',
      'Straighten your arms back to the top by squeezing your triceps.'
    ],
    cues: ['Upper arms do not move', 'Only the elbows bend', 'Control the stretch'],
    back: 'Done lying down so your back is supported. It replaces cable pushdowns since there is no cable machine.'
  },
  'prone-press-ups': {
    name: 'Prone Press Ups', img: 0,
    steps: [
      'Lie face down with your hands under your shoulders, like the bottom of a push-up.',
      'Keep your hips and legs relaxed on the floor.',
      'Straighten your arms to lift your chest, letting your low back sag. Hips stay down.',
      'Hold 1–2 seconds at the top, then lower. Go a little higher each rep if it feels good.'
    ],
    cues: ['Hips stay on the floor', 'Let the back relax and sag', 'Breathe out at the top'],
    back: 'PT exercise (McKenzie extension). Stop and tell your PT if pain spreads further down your leg; pain moving toward your spine is the normal, good response.'
  },
  'anti-rotation-press': {
    name: 'Anti-Rotation Press', img: 2, imgNote: 'Photo shows a cable. Use a band anchored at chest height.',
    steps: [
      'Anchor a band at chest height. Stand side-on to it, feet shoulder-width, holding the band at your chest with both hands.',
      'Step out until there is tension. Brace your abs and glutes.',
      'Press your hands straight out in front of your chest and hold. The band will try to twist you — do not let it.',
      'Hold for the target time, bring your hands back, then face the other way.'
    ],
    cues: ['Do not rotate', 'Ribs down, glutes tight', 'Breathe normally while holding'],
    back: 'PT exercise. Trains your core to stop rotation, which is what protects your back.'
  },
  'pullups': {
    name: 'Pull-ups', img: 2,
    steps: [
      'Hang from the bar with hands slightly wider than your shoulders, palms facing away.',
      'Pull your shoulders down away from your ears first.',
      'Pull your chest toward the bar until your chin is over it, driving your elbows down to your sides.',
      'Lower all the way to a dead hang under control. Loop a band over the bar and under a knee if you can do fewer than 5.'
    ],
    cues: ['Shoulders down first', 'Elbows to back pockets', 'Full hang every rep'],
    back: 'Do not kick or swing. Keep your legs still and slightly in front of you with your abs tight.'
  },
  'band-pull-apart': {
    name: 'Band Pull-Apart', img: 2,
    steps: [
      'Stand holding a light band in front of you at shoulder height, hands shoulder-width apart, arms straight.',
      'Pull the band apart by moving your hands out to the sides until it touches your chest.',
      'Squeeze your shoulder blades together for a second.',
      'Return slowly.'
    ],
    cues: ['Arms stay straight', 'Squeeze the shoulder blades', 'Ribs down — do not arch'],
    back: 'Good for posture and shoulder health after all the pressing and desk time.'
  },
  'cs-row': {
    name: 'Chest-Supported DB Row', img: 2,
    steps: [
      'Set a bench to about 30–45°. Lie face down on it with your chest on the pad, a dumbbell in each hand hanging straight down.',
      'Pull the bells toward your hips, driving your elbows back and squeezing your shoulder blades together.',
      'Pause at the top for a second.',
      'Lower all the way down to a full stretch.'
    ],
    cues: ['Chest stays on the pad', 'Elbows to hips', '1-sec squeeze at the top'],
    back: 'The bench supports your torso, so your low back does not have to hold a bent-over position. That is why it replaced bent-over DB rows.'
  },
  'hammer-curl': {
    name: 'Hammer Curl', img: 2,
    steps: [
      'Stand with a dumbbell in each hand, palms facing your thighs.',
      'Keep your elbows pinned to your sides and curl the bells up, keeping palms facing in.',
      'Squeeze at the top.',
      'Lower slowly all the way down.'
    ],
    cues: ['Elbows pinned', 'No body swing', 'Slow on the way down'],
    back: 'If you have to rock your hips to lift it, go lighter.'
  },
  'dead-hang': {
    name: 'Dead Hang', img: 0,
    steps: [
      'Grab the pull-up bar with both hands, shoulder-width, palms facing away.',
      'Lift your feet and hang with your arms straight.',
      'Let your body get long, but keep your shoulders slightly active (not shrugged up into your ears).',
      'Hang for as long as you can with good grip. Log the seconds.'
    ],
    cues: ['Relax the legs', 'Breathe slowly', 'Shoulders gently engaged'],
    back: 'Hanging gently stretches out your spine. Step down — do not drop — when you are done.'
  },
  'bird-dog': {
    name: 'Bird Dog', img: 0,
    steps: [
      'Get on hands and knees: hands under shoulders, knees under hips, back flat.',
      'Brace your abs. Slowly reach one arm forward and the opposite leg straight back until both are level with your body.',
      'Hold 10 seconds without letting your hips tip or your back arch. Make a fist and squeeze your glute.',
      'Return and switch sides. That is one rep per side.'
    ],
    cues: ['Do not let the hips rotate', 'Reach long, not high', 'Hold the full 10 sec'],
    back: 'One of the McGill "Big 3" for back health. It builds endurance in the muscles that hold your spine steady.'
  },
  'pt-dead-bugs': {
    name: 'Dead Bugs', img: 2,
    steps: [
      'Lie on your back, arms straight up, hips and knees at 90°.',
      'Flatten your low back into the floor and breathe out.',
      'Lower the opposite arm and leg slowly, keeping your back flat.',
      'Return and switch sides.'
    ],
    cues: ['Back flat on the floor', 'Exhale as you reach', 'Slow and controlled'],
    back: 'PT exercise. Done as prescribed.'
  },
  'side-plank-clams': {
    name: 'Side Plank Clams', img: 2, imgNote: 'Photo shows the side plank. Then open the top knee like a clamshell.',
    steps: [
      'Lie on your side, propped on your elbow (elbow under shoulder), knees bent and stacked, feet together.',
      'Lift your hips off the floor into a side plank on your knee.',
      'Holding the plank, open your top knee up like a clamshell, keeping your feet together.',
      'Lower the knee and repeat. Finish the reps, then switch sides.'
    ],
    cues: ['Hips stay lifted and forward', 'Feet stay together', 'Do not roll backward'],
    back: 'PT exercise. Works the side core and the glute muscles that steady your pelvis.'
  },
  'goblet-squat': {
    name: 'KB Goblet Squat', img: 2,
    steps: [
      'Hold a kettlebell by the horns at your chest, elbows pointing down. Feet a bit wider than your shoulders, toes slightly out.',
      'Brace your abs, then sit down between your heels, keeping your chest up.',
      'Go as deep as you can while your back stays flat. Elbows track inside your knees.',
      'Drive through your whole foot to stand up, squeezing your glutes at the top.'
    ],
    cues: ['Chest up, bell tight to the chest', 'Knees track over toes', 'Back stays flat'],
    back: 'Holding the weight in front keeps you upright, which is easiest on the low back. Stop the depth where your low back starts to round.'
  },
  'sl-glute-bridge': {
    name: 'Single-Leg Glute Bridge', img: 2,
    steps: [
      'Lie on your back, one foot flat on the floor near your butt, the other leg straight or knee hugged to your chest.',
      'Push through the heel of the planted foot and lift your hips until your body is straight from knee to shoulder.',
      'Squeeze the glute hard for 1–2 seconds at the top.',
      'Lower slowly. Finish all reps, then switch legs.'
    ],
    cues: ['Drive through the heel', 'Squeeze the glute, not the back', 'Hips stay level'],
    back: 'If you feel it in your low back, you are arching — tuck your ribs down and lift a little less.'
  },
  'rdl': {
    name: 'Romanian Deadlift', img: 2,
    steps: [
      'Stand holding dumbbells (or a kettlebell) in front of your thighs, feet hip-width, knees slightly bent.',
      'Brace your abs and push your hips straight back, sliding the weights down your legs. Back stays flat, knees stay soft.',
      'Stop when you feel a strong hamstring stretch (usually just below the knee) or your back starts to round.',
      'Drive your hips forward to stand up and squeeze your glutes.'
    ],
    cues: ['Hips back, not down', 'Weights stay against the legs', 'Flat back — stop before it rounds'],
    back: 'The most back-sensitive move in the program. Go light and slow, and only go as low as you can with a flat back. Skip it on a flare-up day.'
  },
  'mcgill-curl-up': {
    name: 'McGill Curl-Up', img: 0,
    steps: [
      'Lie on your back with one knee bent and the other leg straight. Put your hands under the small of your back to keep its natural curve.',
      'Brace your abs. Keep your head and neck still and in line, then lift your head and shoulders just an inch or two off the floor.',
      'Hold 10 seconds while breathing.',
      'Lower, and switch which leg is bent halfway through the reps.'
    ],
    cues: ['Tiny lift — not a crunch', 'Neck stays still', 'Hands keep the back arch'],
    back: 'McGill "Big 3". Trains your abs without bending your spine the way sit-ups and crunches do.'
  },
  'reverse-lunge': {
    name: 'DB Reverse Lunge', img: 2,
    steps: [
      'Stand holding a dumbbell in each hand at your sides.',
      'Step one foot back and lower until your back knee nearly touches the floor. Front shin stays roughly vertical.',
      'Keep your chest up and most of your weight in the front heel.',
      'Drive through the front foot to stand back up. Finish the reps on one leg, then switch.'
    ],
    cues: ['Step back, not forward', 'Front heel does the work', 'Tall torso'],
    back: 'Stepping back is easier on the knees and back than forward lunges. Builds single-leg strength for basketball.'
  },
  'calf-raise': {
    name: 'Standing Calf Raise', img: 2,
    steps: [
      'Stand with the balls of your feet on a step or plate, heels hanging off, a dumbbell in one or both hands. Hold something for balance.',
      'Lower your heels as far as they go for a full stretch.',
      'Rise up onto your toes as high as you can and pause for a second.',
      'Lower slowly.'
    ],
    cues: ['Full stretch at the bottom', 'Pause at the top', 'No bouncing'],
    back: 'Calf and Achilles strength helps prevent injuries when you get back to basketball.'
  },
  'suitcase-carry': {
    name: 'KB Suitcase Carry', img: 2, imgNote: 'Photo shows a two-handed farmer carry. Carry one kettlebell in one hand.',
    steps: [
      'Deadlift one heavy kettlebell up beside you like a suitcase, using your legs.',
      'Stand tall, shoulders level. Do not lean toward or away from the bell.',
      'Walk slowly with short steps for the target time.',
      'Set it down using your legs, then switch hands.'
    ],
    cues: ['Shoulders level', 'Stand tall — no side lean', 'Slow, controlled steps'],
    back: 'Trains the side core to keep your spine straight under load. Easier on the back than a two-handed farmer carry with the same weight.'
  }
};

// Lets Pages Functions (the Claude connector) read the exercise library.
globalThis.EXERCISES = EXERCISES;
