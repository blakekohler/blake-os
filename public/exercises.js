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
  },

  // ── Program v3 additions (Dec 2026) ──
  'band-face-pull': {
    name: 'Band Face Pull', img: 2, imgNote: 'Photo shows a cable. Loop a band around the pull-up bar or a post at face height.',
    steps: [
      'Anchor a band at face height. Hold an end in each hand, thumbs pointing back toward you, and step back until the band is tight.',
      'Stand tall with a soft brace, ribs down.',
      'Pull the band toward your forehead, splitting your hands apart so they finish beside your ears, elbows high.',
      'Pause one second, then let it back out slowly.'
    ],
    cues: ['Elbows high', 'Hands finish by your ears', 'Ribs down — no leaning back'],
    back: 'Light, posture-building pull to balance all the pressing and swimming. If you have to lean back to finish the rep, step in and lighten the band.'
  },
  'hk-press': {
    name: 'Half-Kneeling 1-Arm DB Press', img: 2, imgNote: 'Photo shows the standing version. Kneel on the same side as the working arm.',
    steps: [
      'Kneel on a pad with the knee on the pressing side down and the other foot flat in front, both knees at 90°.',
      'Squeeze the glute of the down leg. That tucks your pelvis under and keeps your low back from arching.',
      'Press the dumbbell straight up until your bicep is by your ear. Keep your ribs stacked over your hips.',
      'Lower under control to the shoulder. Finish all reps, then switch sides and knees.'
    ],
    cues: ['Squeeze the down-leg glute', 'Ribs stacked over hips', 'Do not lean away from the bell'],
    back: 'Kneeling locks the pelvis, so you cannot arch your low back to finish a heavy rep. That matters for you: arching narrows the openings the nerves come out of.'
  },
  'tate-press': {
    name: 'DB Tate Press', img: 2,
    steps: [
      'Lie on the flat bench with a dumbbell in each hand, arms straight up, palms facing your feet.',
      'Keep your upper arms still and bend at the elbows so the bells tip in and touch your chest, elbows pointing out.',
      'Press them back up by straightening your elbows.',
      'Go light. This is a triceps move, not a bench press.'
    ],
    cues: ['Elbows point out', 'Bells touch the chest', 'Upper arms stay still'],
    back: 'Done lying down, so your back is supported. Easier on the elbows than skull crushers.'
  },
  'prone-rear-delt': {
    name: 'Prone Rear Delt Raise', img: 2,
    steps: [
      'Lie face down on the flat bench with your chest near the end, a light dumbbell hanging in each hand.',
      'With a slight bend in the elbows, raise the bells out to the sides like wings.',
      'Stop when your arms are level with your body. Squeeze your upper back.',
      'Lower slowly.'
    ],
    cues: ['Wings, not a row', 'Pinkies lead', 'Slow down'],
    back: 'The bench holds you, so your low back does nothing. Good for the shoulders that swimming works hard.'
  },
  'zottman-curl': {
    name: 'Zottman Curl', img: 2,
    steps: [
      'Stand with a dumbbell in each hand, palms facing forward.',
      'Curl both bells up like a normal curl.',
      'At the top, turn your palms to face down.',
      'Lower slowly (3 seconds) with palms down, then turn them back up at the bottom.'
    ],
    cues: ['Up palms up, down palms down', 'Slow on the way down', 'Elbows stay at your sides'],
    back: 'If you swing, your low back takes the load. Use a weight you can lower slowly.'
  },
  'db-pullover': {
    name: 'DB Pullover', img: 2,
    steps: [
      'Lie on the flat bench holding one dumbbell with both hands over your chest, elbows slightly bent.',
      'Breathe out and pull your ribs down toward your hips. Keep them there.',
      'Lower the bell back behind your head in an arc until you feel a stretch in your lats, only as far as your ribs stay down.',
      'Pull it back over your chest with your lats.'
    ],
    cues: ['Ribs stay down', 'Elbows stay soft', 'Stretch, then pull'],
    back: 'If your low back arches off the bench as the bell goes back, you went too far. Shorten the range.'
  },
  'sl-calf-raise': {
    name: 'Single-Leg Calf Raise', img: 2, imgNote: 'Photo shows two legs. Do one leg at a time on a step, holding a wall for balance.',
    steps: [
      'Stand on one foot on a step with your heel hanging off. Hold a dumbbell on the same side and a wall with the other hand.',
      'Lower your heel slowly until you feel a full calf stretch.',
      'Rise as high as you can onto your toes and pause for a second.',
      'Do all reps, then switch legs.'
    ],
    cues: ['Full stretch at the bottom', 'Pause at the top', 'No bouncing'],
    back: 'Strong calves and Achilles help prevent injuries when you get back to basketball.'
  },
  'split-squat': {
    name: 'Rear-Foot Elevated Split Squat', img: 2,
    steps: [
      'Stand about two feet in front of the bench and rest the top of your back foot on it. Hold a dumbbell in each hand.',
      'Lower straight down until your back knee is just above the floor. Your front shin can lean a little forward.',
      'Drive through your whole front foot to stand back up.',
      'Do all reps, then switch legs. Start with bodyweight if your balance is off.'
    ],
    cues: ['Straight down, not forward', 'Torso tall', 'Front foot does the work'],
    back: 'One leg at a time means big leg work with a light load on your spine. It replaces heavy two-leg squats.'
  },
  'hip-thrust': {
    name: 'DB Hip Thrust', img: 2, imgNote: 'Photo shows a barbell. Hold one heavy dumbbell across your hips.',
    steps: [
      'Sit on the floor with your upper back against the long side of the bench and a dumbbell resting on your hips.',
      'Feet flat, about hip-width, knees bent.',
      'Tuck your chin and drive through your heels to lift your hips until your body is flat from shoulders to knees.',
      'Squeeze your glutes for 1 second at the top, then lower.'
    ],
    cues: ['Chin tucked', 'Stop at flat — no higher', 'Squeeze 1 sec'],
    back: 'Stop when your hips are level. Pushing past that bends your low back backward, which narrows the nerve openings. If you feel it in your back, you went too high.'
  },
  'sl-rdl': {
    name: 'Single-Leg RDL', img: 2, imgNote: 'Hold a dumbbell in the hand opposite the standing leg. A fingertip on a wall is fine.',
    steps: [
      'Stand on one leg, knee soft, holding a dumbbell in the opposite hand.',
      'Hinge at the hip. Your free leg goes back as your chest goes forward, like a seesaw.',
      'Stop when you feel a strong hamstring stretch or your back starts to round.',
      'Drive the standing hip forward to stand up tall.'
    ],
    cues: ['Seesaw: leg back, chest down', 'Hips stay square', 'Flat back'],
    back: 'Trains the hip hinge with a fraction of the spinal load of a two-leg RDL. It replaces the RDL, the move your back was most sensitive to.'
  },
  'chinups': {
    name: 'Chin-Ups', img: 2,
    steps: [
      'Hang from the bar with your palms facing you, hands shoulder-width.',
      'Pull your shoulder blades down, then pull until your chin is over the bar.',
      'Lower all the way to straight arms under control.',
      'Stop each set one rep before failure.'
    ],
    cues: ['Shoulders down first', 'Chest to the bar', 'Full hang at the bottom'],
    back: 'Keep your legs still and slightly in front of you. Kipping or swinging bends the low back.'
  },
  'floor-press': {
    name: 'DB Floor Press', img: 2,
    steps: [
      'Lie on the floor with knees bent, feet flat, a dumbbell in each hand at your chest.',
      'Press the bells up until your arms are straight.',
      'Lower until your upper arms touch the floor. Pause for a second.',
      'Press back up from the pause without bouncing.'
    ],
    cues: ['Pause on the floor', 'Elbows ~45°', 'Low back flat'],
    back: 'Your back is flat on the floor, so you cannot arch. That makes this the most back-friendly press in the program.'
  },
  'landmine-press': {
    name: 'Half-Kneeling Landmine Press', img: 0,
    steps: [
      'Wedge one end of a barbell into a corner (a towel protects the wall). Load the other end. Log the plate weight.',
      'Kneel with the working-side knee down, holding the end of the bar at your shoulder.',
      'Squeeze the down-leg glute and press the bar up and forward until your arm is straight.',
      'Lower under control. Finish all reps, then switch sides.'
    ],
    cues: ['Press up and forward', 'Glute tight', 'No leaning back'],
    back: 'The angled press is easy on your shoulders, and kneeling keeps your low back from arching.'
  },
  'farmer-carry': {
    name: 'Farmer Carry', img: 2,
    steps: [
      'Pick up a heavy dumbbell in each hand, using your legs.',
      'Stand tall, shoulders back and down, abs braced.',
      'Walk slowly with short steps for the target time.',
      'Set them down using your legs, not your back.'
    ],
    cues: ['Tall and proud', 'Short steps', 'Grip hard'],
    back: 'You have carried 70s comfortably. Start lighter and work back up. Skip on a flare day: two-hand carries load the spine more than one-hand carries.'
  },
  'bear-crawl': {
    name: 'Bear Crawl', img: 0,
    steps: [
      'Start on hands and knees, hands under shoulders, knees under hips.',
      'Lift your knees one inch off the floor. Your back should be flat enough to balance a glass of water on it.',
      'Crawl forward with opposite hand and foot moving together, small steps.',
      'Go forward and back for the time. Knees never touch.'
    ],
    cues: ['Knees an inch off the floor', 'Flat back', 'Small, quiet steps'],
    back: 'A moving bird dog. It trains your core to hold your spine still while your arms and legs move, which is the skill basketball needs.'
  },
  'nerve-slider': {
    name: 'Sciatic Nerve Slider', img: 0,
    steps: [
      'Sit tall on the edge of a chair or bench, hands relaxed.',
      'At the same time, straighten one knee (toes up) and tip your head back to look up.',
      'Then bend the knee back down and tuck your chin to look down.',
      'Move smoothly back and forth, 10 times, then switch legs.'
    ],
    cues: ['Leg out = head up', 'Leg in = head down', 'Gentle — no stretch at the end'],
    back: 'Helps the nerve slide where scar tissue can make it stick after surgery. It is a slide, not a stretch: you should feel little or nothing. If it pulls or tingles, make the movement smaller.'
  },
  'plank': {
    name: 'Front Plank', img: 2,
    steps: [
      'Forearms on the floor, elbows under shoulders, legs straight behind you.',
      'Squeeze your glutes and pull your ribs down so your body is one straight line.',
      'Breathe slowly and hold.',
      'End the set when your hips sag or your low back starts to feel it.'
    ],
    cues: ['Glutes tight', 'Ribs down', 'Straight line, no sag'],
    back: 'Sagging hips arch the low back. Your time ends when your form does. Working toward the 5-minute plank goal.'
  }
};

// Lets Pages Functions (the Claude connector) read the exercise library.
globalThis.EXERCISES = EXERCISES;
