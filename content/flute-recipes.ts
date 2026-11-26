/**
 * The flute recipe book (Nov 25): years of lesson notes, sorted by "if I want to do this, what do I do".
 *
 * Organised from one long, messy note (English and Chinese mixed, as it was written). Each recipe has a short core
 * (the cues that came up again and again: what to try first) and then everything else, grouped by body part, with
 * what to practise and what to check when it isn't working. Her own Chinese cues are kept where they are the cue
 * itself (睡觉的人, 铅笔贴...); the Glossary says what each image means.
 *
 * Printed handouts are kept apart in HANDOUTS, summarised rather than copied.
 */

export type RecipeGroup = { heading: string; items: string[] };
export type Recipe = {
  id: string;
  title: string;
  zh: string;
  /** One grey line under the title: when you'd open this. */
  when: string;
  /** The recipe itself: what to try first, in order. */
  core: string[];
  groups: RecipeGroup[];
  practice?: string[];
  /** "If it still isn't working": causes found before. */
  fixes?: string[];
};
export type RecipeShelf = { id: string; title: string; zh: string; recipes: Recipe[] };

const setup: Recipe = {
  id: "setup",
  title: "My setup",
  zh: "我的基本配方",
  when: "Before anything else. The nine things every good day has in common.",
  core: [
    "Breathe lots of air, low and into the back (吸到背). Open the soft palate and the space between the molars.",
    "The sound comes from low, low in the abs. Upper body stays loose.",
    "Wasabi: open the nasal space behind the nose and the back of the head.",
    "Soft jaw, like a sleeping person (睡觉的人), dropped by gravity.",
    "Drop the shoulders.",
    "Tongue wide and flat, a little forward and in the middle, so the root never blocks the air.",
    "Lips long and moist. Blow from the moist part of the lower lip (往下嘴唇吹).",
    "Roll out a little. The lip plate rests on the chin like a pencil (铅笔贴); don't cover too much.",
    "Bring the flute to you. Head a little back, never leaning toward the stand.",
  ],
  groups: [
    { heading: "Mouth", items: [
      "Back teeth always open. Loud: front teeth open too. Soft: front teeth closer.",
      "Round shape in the mouth, like a soft boiled egg standing tall (竖着).",
      "Space between the lips and the teeth, air in the cheeks.",
      "Lower teeth a tiny bit forward (下牙往前一点), never back.",
    ] },
    { heading: "Lips", items: [
      "Lower lip puffy, like a memory foam pillow, extending the lip plate. Think of Sébastian Jacot's or Pahud's lip.",
      "Don't pull the corners (嘴角不要超过鼻翼). Whistle shape, a little pout.",
      "Upper lip just exists. It's open at the philtrum (人中), not pulled down over the teeth.",
      "Galway sound: puff of air inside both lips.",
    ] },
    { heading: "Air", items: [
      "Lots of air blowing through the whole phrase.",
      "Blow down toward the back wall, like a badminton arc (打羽毛球抛物线).",
      "Air around the molars, all the sound wrapped in air (所有的声音有气包裹住).",
    ] },
  ],
  fixes: [
    "Sound airy: put the flute lower and cover a bit more.",
    "Sound unfocused: lower lip covers the hole, head not forward, lower teeth forward.",
    "Undertone: the throat is tight, or blow from the top teeth (上牙吹出来).",
  ],
};

const low: Recipe = {
  id: "low-notes",
  title: "Low notes",
  zh: "低音",
  when: "Low G and below, or any time the bottom of the flute won't speak or sounds thin.",
  core: [
    "Put the flute lower on the chin and roll out a little.",
    "Open the back teeth. The jaw drops down, not back (下牙往下，不是往后).",
    "Bigger aperture, puffy lips, corners not pulled (wuuu).",
    "Blow down into the flute, about 45 degrees, toward a back wall far below.",
    "Tongue forward, root dropped, wide and low.",
    "Warm air from the lower abs. Release the chest (uhhhh, ohhh).",
    "Head up. Don't look down.",
  ],
  groups: [
    { heading: "Mouth and jaw", items: [
      "Open the molars and the back of the upper palate (放松上颚靠后的地方).",
      "An apple in the mouth (上颚对着). Space between the throat and the back of the mouth.",
      "Not from the throat: no \"iiii\" or \"ehhh\", no grit.",
      "Soft jaw, dropped gently.",
    ] },
    { heading: "Lips", items: [
      "Lower lip puffy and spread on the plate, so it feels like it's not on the teeth.",
      "Upper lip guides the air but isn't tight: open at the philtrum, not squeezed.",
      "Air between the lips and teeth, air in the cheeks.",
      "Don't centre it, spread it (滑滑 hwa). The lower lip is free, not pressed.",
      "Still blow from the moist part of the lower lip. Don't stretch it sideways.",
      "High notes lead with the lower lip, low notes with the upper lip.",
    ] },
    { heading: "Air", items: [
      "Lots of pressured, warm air. A long, big air column.",
      "Think of the lower octave to find the low fundamental.",
      "Like an oboe: blow into the tube.",
      "Slightly slower air than higher up.",
    ] },
    { heading: "Body", items: [
      "Support drops to the lower belly. Belly soft, sitting on the air.",
      "Chest sound, resonance in the body. You are a sound box.",
      "Relax the collarbone, shoulders and ears.",
      "Right hand pushes the flute forward so it's stable.",
    ] },
  ],
  practice: [
    "Flutter in the low register, starting on low D or C#. Don't over focus or overblow: place it, spread it.",
    "Harmonics, and sing and play, especially on low notes.",
    "Arnold's low register exercise.",
    "Very loud lower register long tones.",
    "Long tones that drop to low notes, with a taper.",
  ],
  fixes: [
    "Flute too high on the chin: you'll feel you have to move a lot between octaves.",
    "Head too far forward: bring it back.",
    "Tongue not flat behind the lower teeth: lower teeth drop, \"ohh\".",
    "Chest tight or shoulders up.",
    "Too edgy: drop more.",
  ],
};

const lowArticulation: Recipe = {
  id: "low-articulation",
  title: "Low note articulation",
  zh: "低音吐音",
  when: "Short, clear, strong notes at the bottom of the flute.",
  core: [
    "\"Da ga\", strong, with the tongue tip on the hard part. Front of the tongue (ne ne), not the very tip.",
    "Lower lip puffy and more on the plate: cover and roll out.",
    "Tongue root down and out of the way.",
    "Soft jaw, lips long, corners together.",
    "Support from the lower abs, steady air pressure.",
  ],
  groups: [
    { heading: "Loud low tonguing (and flutter)", items: [
      "Open the teeth, especially the molars.",
      "Wasabi, small embouchure, thick lower lip.",
      "Continuous support from the core, good posture.",
      "Upper body, chest and jaw loose. Daga daga.",
    ] },
    { heading: "Edgy low notes", items: [
      "Focused aperture, the air resonating between the lips.",
      "Sigh out a big volume of air (叹气).",
    ] },
    { heading: "Body", items: [
      "Relax the bottom of the ribs, breathe deep, relax the arms.",
      "Lower lip moist and firm, neck soft, don't roll in.",
    ] },
  ],
  practice: [
    "Before playing B4: stick your tongue out, then drop the root of the tongue.",
    "Huhuhu on low notes to find where the tongue sits.",
    "Low note accents and flutter.",
  ],
};

const high: Recipe = {
  id: "high-notes",
  title: "High notes",
  zh: "高音",
  when: "The top octave: speaking cleanly, not sharp, not pinched.",
  core: [
    "Don't pinch. Soft jaw, soft face; move the lips, not the throat (yuuu, eeee, like a kiss).",
    "Puffy lower lip covering the hole. Blow up from the lower lip.",
    "Tongue forward, a little hollow like a spoon tasting the note.",
    "Air speed from the stomach. Support ready before you start.",
    "Roll out. Lower teeth a little forward.",
    "Head not forward.",
  ],
  groups: [
    { heading: "Angle", items: [
      "mf: blow about straight ahead.",
      "Soft: blow more upward. Feel a little resistance.",
      "Blow across, not down into the flute.",
    ] },
    { heading: "Too sharp or too thin", items: [
      "More space, less \"eee\": more O, but not in the throat.",
      "A slightly looser aperture.",
      "Going up: release the upper body, keep the support, soft lips and jaw.",
    ] },
    { heading: "Not airy", items: [
      "More support, not more lip. Blow across.",
      "Air in the cheeks.",
    ] },
  ],
  practice: [
    "Start really soft on a high note: Prokofiev, D up to high D. Deep abs, front teeth close, soft jaw, roll out, blow up.",
    "pp high notes held long.",
    "Go to high E and F# and find their placement.",
    "High F#: see the handout (crack it on purpose, then from the D harmonic).",
    "Loud high long tones, 16 seconds.",
  ],
  fixes: [
    "Cracking: under supported. Support first, then the lip.",
    "Airy first note: set the air and support before starting.",
  ],
};

const soft: Recipe = {
  id: "soft",
  title: "Soft playing",
  zh: "弱奏",
  when: "pp with a core: energy and spin, not just less air.",
  core: [
    "Air speed. Soft playing needs energy and spin.",
    "Small aperture: lower lip forward and super puffy (小鸡嘴); blow where the moist inner parts of the lips meet.",
    "Tongue up and forward, like French ü or yüh. The tip itself isn't high.",
    "Front teeth closer, jaw a little forward, sad corners (哭脸).",
    "Angle across, from the tip of the upper teeth.",
    "Support from the stomach, aimed upward. Jaw and cheeks still relaxed.",
  ],
  groups: [
    { heading: "Embouchure", items: [
      "It's a tiny version of the forte embouchure, formed further forward. The setup is the same.",
      "Lower lip on the plate, covering about half the hole.",
      "Space between the upper lip and the upper teeth.",
      "Flute a little far, lips long, flute a little lower. Aim at the same sweet spot.",
    ] },
    { heading: "Body", items: [
      "Expand the rib cage to support.",
      "Wasabi: feel the sound going back toward the head.",
      "Relax jaw, teeth, neck and shoulders. Bring the flute to you.",
    ] },
    { heading: "A more muted soft sound", items: [
      "Teeth close, \"eeee\".",
    ] },
  ],
  practice: [
    "<> on long tones.",
    "From no sound to sound (反向吹弱).",
    "Start soft like the Poulenc sonata.",
    "pp high notes held long.",
  ],
  fixes: [
    "Undertone or sagging: not enough air speed.",
    "Vibrato too slow: the air is too slow.",
    "Going flat: faster air, tongue higher.",
  ],
};

const loud: Recipe = {
  id: "loud",
  title: "Loud playing",
  zh: "强奏",
  when: "A full sound that fills the hall without going sharp or tight.",
  core: [
    "Bigger space in the mouth: open teeth, jaw forward and down, a watermelon in the mouth.",
    "As you get louder, grow the space into a huge resonance chamber. Drop the corners.",
    "A big volume of warm air (oceanic air) from low support. Belly soft: don't squeeze the air shut.",
    "Upper lip directs the air down. Bigger aperture.",
    "Release the chest, sigh it out. Open the throat (嗓子对着呕出来).",
    "Don't damp it with muscles: soft fingers, jaw, cheeks, neck, ears.",
    "Think \"I'll let the sound fill the hall\", not \"I'm forcing the sound\".",
  ],
  groups: [
    { heading: "Not sharp", items: [
      "Keep the tongue about where it was. Dropping it makes loud notes sharp.",
      "Open jaw (uhhh), head back away from the stand, air not aimed high, neck long.",
      "Think of the vibrato going down in pitch.",
    ] },
    { heading: "Mouth", items: [
      "Vowel: OOOO, ahhn.",
      "Think of the embouchure as far back, space in the mouth, air in the cheeks.",
      "Lower lip puffy, lips \"ohhh\", still fast air.",
    ] },
    { heading: "Body", items: [
      "Lower abdominal support, like coughing.",
      "Don't roll in.",
      "Sighing with the breathing bag: a lot of air coming out.",
    ] },
  ],
  practice: [
    "Very loud lower register.",
    "Loud for 4 beats, then 16.",
    "Mouse scale, played loud.",
    "Loud high long tones, 16 seconds.",
  ],
};

const taper: Recipe = {
  id: "taper",
  title: "Tapering and phrase endings",
  zh: "收尾",
  when: "A seamless taper, and last notes that don't clip, sag or go flat.",
  core: [
    "Taper with the lips, not the throat.",
    "Keep the air pressurized. Don't let the tongue drop; move it a little forward, soft and wide.",
    "Arrive on the note first, then taper late.",
    "The belly works, not the jaw (肚子用力不是下巴用力).",
    "Soften the jaw but don't pull the lower lip in. Keep it puffy: that's what stops the fuzz.",
    "Think of the pitch above. Teeth gently a little closer.",
  ],
  groups: [
    { heading: "Ideas", items: [
      "One column stretched long, supported from below.",
      "Taper into the breath: it's a circle. Blow past the end of the phrase, then release to breathe.",
      "Try a sad face (哭脸) to bring the tongue forward with it.",
      "The sound moves further away, behind the head (变远头后面).",
    ] },
  ],
  fixes: [
    "Last note short or flat: the air goes out of the chest. Keep the support to the end.",
    "On the last bit of a long note or a trill I drop support for a moment.",
    "Don't taper or cut the air with the throat.",
  ],
  practice: [
    "High F# up, soft taper.",
    "Long tones that end in a taper.",
  ],
};

const connect: Recipe = {
  id: "connect",
  title: "Connecting notes and intervals",
  zh: "连音和音程",
  when: "Legato, wide leaps, and big intervals up or down.",
  core: [
    "Stable flute: steady elbow, the same pressure on the lip plate.",
    "Keep the lower lip soft. Don't pull the corners.",
    "Keep the air going between notes, like an imaginary crescendo.",
    "Change the embouchure and space just before you arrive, like a dotted note leading in.",
    "Soft, smooth jaw. Soft fingers; don't smash the keys.",
    "Tongue glides (laaa to eee), flexible and wide.",
  ],
  groups: [
    { heading: "Wide intervals", items: [
      "Going high: sad corners (哭脸).",
      "Going down to low: \"eee\" hollow, the tongue stays at the same height and the jaw moves.",
      "Nasal and guttural space; no guttural for high notes.",
      "F# to F#: don't roll in, blow across, don't tighten, let the air out of the chest.",
    ] },
    { heading: "The line", items: [
      "Skeleton notes: avoid little swells, feel where the long line goes. Sing through.",
      "Don't over-phrase between goal notes: go to it or go away from it.",
      "Vibrato on continuous air adds resonance; it doesn't cut the note.",
      "No bar lines: a light crescendo on the leading note.",
    ] },
  ],
  practice: [
    "G, C#, F# connected: crescendo, vibrato, fullness of tone.",
    "C#, D#, G# (the Faune): change the space before the next note.",
    "Hard intervals: high F to A♭, high E to A♭, high D to E, high F to D, G to B♭.",
    "Tremolo at 120, 4 notes: half steps high B C, low C# C, low C B; whole steps high F# G#, G# A#; major third high D F#.",
    "Trevor Wye flexibility exercises.",
  ],
};

const articulation: Recipe = {
  id: "articulation",
  title: "Articulation and double tonguing",
  zh: "吐音和双吐",
  when: "Clean, light, bouncy articulation at any speed.",
  core: [
    "Air first: air > tongue > fingers. Don't chew on the articulation.",
    "Teeth closer for tonguing.",
    "Tongue soft and wide, using the flat front part, not the tip (de ge ne ge).",
    "As much tone as articulation: fast air, a vowel and the right placement.",
    "Lower lip thick and relaxed; lips long and moist (wuuu).",
    "Staccato means separated, not short of tone: keep the sound ringing. Lips stay still.",
  ],
  groups: [
    { heading: "Crisp and light", items: [
      "Wuuu, cloudy. Bring the flute to you.",
      "Very fast air. \"T k\", not \"da ga\".",
    ] },
    { heading: "Loud and clear", items: [
      "Tongue root lower, jaw open, wide tongue.",
      "Aim at the wall through the lower lip.",
    ] },
    { heading: "Soft and clear", items: [
      "Soft tongue; the lips have structure.",
      "Angle not too rolled out. The air speed articulates.",
    ] },
    { heading: "Double tonguing", items: [
      "Ne ge, de ge, ta ka, du gu. Fast doubles feel like flutter tonguing.",
      "Tongue wide against the sides of the teeth, sent forward in the middle.",
      "Low register: tongue further back. High register: tongue forward.",
      "Relaxed 次可次克 (ci ke) makes less noise.",
      "Support is like the string you pluck on a string instrument.",
    ] },
  ],
  practice: [
    "Double tonguing fast and clean, up to 180.",
    "Scales in different articulations, up to 160.",
    "Different articulations lined up with the fingers.",
  ],
  fixes: [
    "Teeth too wide.",
    "Mushy: use the full bow, lots of air around a wide tongue.",
  ],
};

const flutter: Recipe = {
  id: "flutter",
  title: "Flutter tonguing",
  zh: "花舌",
  when: "Flutter for its own sake, or as a tool to free the air.",
  core: [
    "It's like super fast double tonguing.",
    "The sides of the tongue wide, near the teeth. The relaxed tip vibrates.",
    "Tongue very far forward and up, almost in front of the teeth.",
    "Lower lip puffy.",
    "The air matters more than the tongue.",
  ],
  groups: [
    { heading: "By register", items: [
      "Low: guttural, tongue forward so the root doesn't block, slower air, space between the lips like a tunnel.",
      "Higher: faster air, lower teeth forward.",
    ] },
    { heading: "Also", items: [
      "The pressure point is on the upper gum, just behind the upper teeth.",
      "Soft jaw by gravity, drop the shoulders, relax the ears, wasabi.",
      "Find the throat position by singing; it helps flutter too.",
    ] },
  ],
};

const vibrato: Recipe = {
  id: "vibrato",
  title: "Vibrato",
  zh: "揉音",
  when: "Vibrato that sits inside the sound and never slows the air.",
  core: [
    "Start it right away.",
    "It comes from low in the throat, at the vocal cords (think of a necklace), not the mouth.",
    "Integrate it into the sound: not too wide, not far above or below the pitch.",
    "\"mhm mhm mhm\", not \"ha ha ha\". It doesn't start the air.",
    "Ride it on continuous air, blowing forward in the direction of the air.",
    "Think up and down, not just up.",
  ],
  groups: [
    { heading: "Also", items: [
      "Find a vibrato that doesn't slow the air; air speed keeps it from getting wide.",
      "Tongue not too far back.",
      "Blowing too far down lets the vibrato run outside the pitch.",
      "Vibrato on every note when working on fast passages.",
    ] },
  ],
  practice: [
    "Vibrato attack exercise: the air goes straight out with support, not bent down.",
    "Same long tone with no vibrato, then with.",
  ],
};

const tone: Recipe = {
  id: "tone",
  title: "Tone, resonance and projection",
  zh: "音色、共鸣和投射",
  when: "A big, warm, ringing sound with a low fundamental that fills the hall.",
  core: [
    "Tone is 90% air (breathing and posture) plus letting the air out of the body.",
    "An O in the mouth, tongue flat and wide on the bottom, like a person asleep with their mouth open.",
    "Nasal space (wasabi, the head) plus guttural space (throat, chest).",
    "Release the chest, like a sigh. Don't trap the air in the ribs.",
    "Soft jaw. Resonance in the jaw, lips, cheeks, collarbone and vocal cords.",
    "No muscle damping the sound: soft fingers, arms, jaw, ears.",
    "Imagine a big hall: throw the sound and let it settle there. You are a sound box.",
  ],
  groups: [
    { heading: "Sweet sound", items: [
      "Sweetness comes from air directed by the tongue and the lower lip.",
      "Space between the teeth and the upper lip.",
      "Lower lip covering, from the moist part.",
    ] },
    { heading: "Colours", items: [
      "Dense or edgy: nasal, upper lip.",
      "Warm and resonant: more air, release the chest.",
      "Pale: wuuu, bigger aperture, blowing up.",
      "Heavy, sweet, dark, shallow: vary the harmonics.",
    ] },
    { heading: "Focus", items: [
      "Lower lip relaxed, lots of space between the tongue and the palate.",
      "Head not forward, tongue forward, moist kiss.",
      "Roll out, flute a little lower; the lower lip didn't cover enough.",
      "Air spinning behind the lips, a balloon in the mouth.",
    ] },
  ],
  practice: [
    "Sing and play; harmonics; flutter.",
    "High harmonics to find the spin in the sound.",
    "Scales for different colours.",
    "Imitate recordings.",
  ],
  fixes: [
    "Listen for the ring of the sound, not the impact.",
    "Think air flowing through, not blowing the air. Resonance instead of effort.",
  ],
};

const breathing: Recipe = {
  id: "breathing",
  title: "Breathing and support",
  zh: "呼吸和支撑",
  when: "Breathing deep and quiet, and support that lasts to the end of the phrase.",
  core: [
    "Breathe to the bottom of the lungs and into the back. The ribs go wide, front, back and sides; the chest doesn't lift.",
    "Keep the throat open as you breathed in (an O, a polite yawn, the back of the throat cool). Keep that shape as you play.",
    "On the in breath the jaw is very relaxed, together with the neck and collarbone. No alligator breaths.",
    "Support: abs descending outward in a J, like coughing; the pelvic floor; lower belly in a little.",
    "Don't brace. Ribs float and don't collapse as you breathe out.",
    "Use all the air, then release completely.",
  ],
  groups: [
    { heading: "Breathing in", items: [
      "Try breathing through the nose and mouth together, opening the soft palate.",
      "Breathe in on the vowel you are about to play.",
      "Like drawing a bow, a little backward. Wider, not taller.",
      "The tongue rests in the dip by the teeth and feels cool.",
      "Pelvis relaxed, tailbone down.",
    ] },
    { heading: "Support", items: [
      "Loud: support from the lower belly. Soft: support from the stomach, aimed up.",
      "Separate the relaxation of tongue, jaw, lips and mouth from the core muscles.",
      "Support is like the string you pluck on a string instrument.",
      "Sustain the air, especially at the ends of notes and runs.",
    ] },
    { heading: "Planning", items: [
      "Mark all breaths. Have discipline about where you breathe.",
      "Practise relaxed catch breaths.",
    ] },
  ],
  practice: [
    "Breathing bag.",
    "Running with a breathing trainer.",
    "Loud long tones for lung capacity.",
  ],
};

const posture: Recipe = {
  id: "posture",
  title: "Posture and holding the flute",
  zh: "站姿和持笛",
  when: "Before playing, and whenever the sound gets airy or tight.",
  core: [
    "Bring the flute to you. Don't lean toward it: space in front of you, step back from the stand.",
    "Head a little back, like a small pillow behind it, or reaching for a badminton shuttle.",
    "Flute low on the chin, the lip plate along the chin like a pencil (铅笔贴). Hole straight up. Don't roll in.",
    "Right hand a little forward, elbow open; armpits free, not squeezing.",
    "Stand on both feet, spine long, knees straight, hips not sticking out.",
    "Hold it with the back and upper arms, not the fingers. Drop the shoulders.",
  ],
  groups: [
    { heading: "Hands", items: [
      "Hold with the fleshy part of the right thumb; no bone touching the flute.",
      "Right pinky supports; left hand curved.",
      "Fingers curved like playing piano; back of the hand relaxed.",
      "Right hand pushes forward, left hand back. Rotate a tiny bit left.",
    ] },
    { heading: "Body", items: [
      "Feet one a little ahead of the other, standing between both.",
      "Turn the head a little left to free the right hand.",
      "Don't hunch, especially breathing in.",
      "Elbow steady and balanced.",
    ] },
  ],
  fixes: [
    "Airy sound: the head is forward.",
    "Tongue root blocking: the head is forward, which pulls the tongue back.",
    "Mid D too high: the flute is too far out and up.",
  ],
};

const technique: Recipe = {
  id: "technique",
  title: "Fingers and technique",
  zh: "手指和技术",
  when: "Fast passages: even, clean, not rushing, not gripping.",
  core: [
    "Soft fingers. Touch the keys, don't click or smash them.",
    "Relax the arms, thumbs and wrists.",
    "A stable flute: steady elbow, right hand forward, left hand back.",
    "Blow and relax everything else; just wiggle the fingers. Air before fingers.",
    "Subdivide and think 15% slower. Don't rush sixteenths before a downbeat.",
  ],
  groups: [
    { heading: "Also", items: [
      "Don't close up the sound when playing fast: sing and play, flutter, vibrato.",
      "Think of the rhythm as a lyrical gesture; every note as long as possible.",
      "A faster tempo shows the weak spots.",
    ] },
  ],
  practice: [
    "An hour of technique every day.",
    "Scales at 160; pinky exercises.",
    "A B C D E D E D; G to B♭ with the regular fingering; low E C E C#.",
    "High register F A♭ F# A D G# G# B.",
    "D to F# in the middle register.",
  ],
};

const tension: Recipe = {
  id: "tension",
  title: "Tension check",
  zh: "放松检查",
  when: "Between pieces, or whenever the air feels stuck.",
  core: [
    "Ears soft.",
    "Jaw soft; feel the space between the molars.",
    "Tongue root relaxed, tongue wide.",
    "Collarbone and shoulders dropped.",
    "Neck soft, especially the back of it.",
    "Eyebrows still: raising them tightens the throat. Don't squeeze the eyes shut either.",
    "Fingers and arms soft.",
  ],
  groups: [
    { heading: "Air stuck in the throat", items: [
      "It happens when nervous. Check the lower lip forward, how open the teeth are, head position, where the air aims and the tongue (tip forward, root dropped).",
      "Keep the tongue wide, like breathing through the nose; don't let it fall back going higher.",
      "Not \"ehhh\": a pulled-back tongue root locks the air.",
      "Try singing it to find resonance in the chest.",
    ] },
  ],
  practice: [
    "Pat the neck, shoulders and collarbone between pieces.",
    "When I start overthinking: record or just practise.",
  ],
};

const notes: Recipe = {
  id: "note-by-note",
  title: "Note by note",
  zh: "每个音",
  when: "Angles, tongue positions and tendencies for particular notes.",
  core: [
    "Low register down to D#: lower teeth straight down, open the angle of the molars, blow down into the hole.",
    "Middle A to F: about 45 degrees.",
    "Middle E to A: lower teeth forward, 45 degrees.",
    "High: blow forward. Feel the crown of the head.",
    "Every note has a most resonant angle, made mostly by the lower teeth, tongue and jaw.",
  ],
  groups: [
    { heading: "Notes", items: [
      "C#: tongue low, soft jaw. Check the flute sits right on the jaw.",
      "D: tongue in the middle, wide. Don't let it go flat.",
      "E♭: lower teeth forward, lower lip supported from below, blow down, tongue in the middle.",
      "Middle E: lower teeth forward, blow down, tongue in the middle, sweet. Watch for undertone.",
      "G: a hard note for resonance and colour. Wasabi, soft jaw, tongue root a little forward, blow down, mouth more open.",
      "A♭: add air support.",
      "B♭: lower teeth forward, air between teeth and lips, wasabi, don't overblow.",
      "C: relax the jaw, tongue higher.",
      "G#: relax the jaw.",
      "Middle register E to C: tongue tip higher and lower teeth forward, or they sound flat.",
      "High E: very resistant; find its placement.",
      "C# and high E♭: watch the intonation.",
    ] },
  ],
};

const piccolo: Recipe = {
  id: "piccolo",
  title: "Piccolo",
  zh: "短笛",
  when: "Everything that's different on piccolo.",
  core: [
    "Put it lower, on the jaw, not on the lower teeth. Light pressure but keep contact.",
    "Lower lip a memory foam pillow, thick and long. Piccolo far from the lip.",
    "Teeth firm and close for the middle and high register; aim at the top teeth.",
    "Small embouchure (小鸡嘴), roll out.",
    "A lot of fast air (oceanic breathing).",
    "Soft fingers, like holding a big sweet potato. Drop the shoulders, armpits open.",
  ],
  groups: [
    { heading: "By register", items: [
      "Low: lower lip puffy, more cheek, less upper lip; don't aim too far down. Space all around between the teeth.",
      "Middle: wasabi, long lips, jaw low, hear the low fundamental.",
      "High: focused air on the wall, the whole tongue forward, no tension in fingers or neck.",
      "Highest: very wasabi, teeth super close (lower teeth reach for the upper), firm lips, air in the cheeks, blow down.",
    ] },
    { heading: "Not cracking", items: [
      "Air between both lips and between the upper and lower teeth.",
      "Nostrils open, lips and teeth forward, lips firm.",
    ] },
    { heading: "Also", items: [
      "Not right over the hole: rest on the blank edge beside it.",
      "Octaves: don't change the angle, change the space in the mouth and the distance.",
      "Sweet sound: space between the teeth and the upper lip.",
      "Faster air so it doesn't go flat. Keep the dynamic the same while you fix pitch.",
      "Any tension (finger, neck, chest) mutes the sound.",
      "Face muscles still.",
    ] },
  ],
  fixes: [
    "Intonation tendencies (low octave): D super flat, E and F flat, A super flat, B to C# sharp.",
    "Middle octave: E to G sharp (F# and G very sharp), B to C# flat, D super flat, D# sharp.",
    "High: F to G resist, use an alternate for G#, A sharp, A# flat, B super sharp (alternate: first trill key instead of the second), C super sharp.",
    "Hard intervals: middle G♭ to high F, middle F# to high F#.",
  ],
};

const warmup: Recipe = {
  id: "before-playing",
  title: "Before playing",
  zh: "吹之前",
  when: "Getting the body ready in five minutes.",
  core: [
    "Breathing bag.",
    "Hold the flute over your head or away from you, then bring it to the body.",
    "Stretch.",
    "Open the mouth and flex the jaw; stick the tongue out.",
    "Flutter tongue.",
    "Relax arms, neck and upper chest. Let the jaw open.",
  ],
  groups: [],
};

const daily: Recipe = {
  id: "daily",
  title: "Every day",
  zh: "每天练",
  when: "The routine, and the measurable goals.",
  core: [
    "Start soft on a high note, with support. A beautiful, seamless taper.",
    "Long tones: pitch, posture, beginnings and ends, fingers not disturbing the air, eyebrows still.",
    "Intervals, keeping the air between notes up and down.",
    "Low notes and low note tonguing; flutter, especially low.",
    "Harmonics, sing and play.",
    "Technique: scales at 160, pinky exercise, articulation.",
    "Excerpts: three a day, recorded, fixing one thing each, ten minutes each.",
  ],
  groups: [
    { heading: "Hard numbers (against the wall, with a mirror)", items: [
      "How long you can hold a long tone.",
      "Very loud, and very soft: ppp to fff to ppp.",
      "Double tonguing fast and clean at 180.",
      "Different articulations (ta ka, da ga) lined up with the fingers.",
      "Different colours.",
      "Scales in different articulations to 160.",
    ] },
    { heading: "Habits to get rid of", items: [
      "Left corner pulling up.",
      "Noisy breaths, or shoulders and back slumping while breathing in.",
      "Head forward, hips out, rolling in.",
      "Clipping the last note.",
      "Intonation on C# and high E♭.",
      "Tapping the foot.",
      "Tension in tongue, jaw, chest, throat, shoulders, arms.",
      "Undertone on E.",
    ] },
  ],
  practice: [
    "Mouse long notes; Leonora scale up, resonant on every note.",
    "Telemann octave practice in E.",
    "Scales with the camera on, watching the embouchure.",
    "Run Mozart and excerpts every day.",
  ],
};

const mindset: Recipe = {
  id: "mindset",
  title: "Mindset and performing",
  zh: "心态和演出",
  when: "Practising with intention, and staying steady under pressure.",
  core: [
    "The only goal: it sounds great to listen to. Sing.",
    "I don't need to play perfectly; I want to be the most generous with my air.",
    "Figure out exactly what you need to do, and then do it.",
    "Any bad habit you truly agree is bad can change in a second.",
    "Calm feeling, calm execution. Less movement in the elbows, body and face.",
    "Practise with 100% focus and intention, every second of it.",
  ],
  groups: [
    { heading: "Consistency under pressure", items: [
      "Project from low, release the chest, good posture. Practise playing very loud.",
      "In the practice room: imagine the conductor, try different tempi, set alarms and record, have someone sit in.",
      "Ends of phrases keep their sound.",
      "Mentally strong: I can play from memory, I can play precisely.",
    ] },
    { heading: "Record yourself and check", items: [
      "Rhythm, intonation.",
      "Supported air and tone on every note, especially ends of notes and runs. A relaxed setup.",
      "The line, not vertical playing. Dynamic contrast. Articulation.",
    ] },
    { heading: "Building phrases", items: [
      "Phrase endings and conversations; answering phrases.",
      "Sound in motion; a hierarchy of beats.",
      "Enunciation and inflection, like up bow and down bow.",
      "Exaggerate the line: full at the peak, less in the valley. Convince people of the phrasing.",
      "An artist of breath: like singing, don't cut the sound.",
    ] },
  ],
};

const pieces: Recipe = {
  id: "pieces",
  title: "Piece notes",
  zh: "曲目笔记",
  when: "Notes on particular pieces.",
  core: [
    "Mozart G major, first movement: flowing, precise, shaped, articulate. A concerto, not a sonata: generous air, toward the audience.",
  ],
  groups: [
    { heading: "Mozart G major, first movement", items: [
      "The thirds.",
      "Don't rush the sixteenths, especially before a downbeat. Metronome by the bar, then every two bars.",
      "Even sixteenths: the first two not too heavy, the last two not too light, so it flows.",
      "A late taper: hear the pitch first.",
      "Use the air through the sixteenths, up down up down, sing through.",
      "Staccato means separated, still a good, ringing tone. Air over tongue, lifted.",
      "Trills: blow through the whole trill, practise them backwards, energy on the resolution. Not too sweet or French.",
      "Craft it from the back. Keep 90 degrees of contact.",
      "D to F#: lift the right third finger.",
    ] },
    { heading: "Mozart G major, second movement", items: [
      "Flute balanced. The tone of the last note.",
      "Taper: don't let the tongue drop or the air slow; keep it pressurized, tongue a little forward, soft and wide.",
      "Practise the trills and their intonation.",
    ] },
    { heading: "Dutilleux", items: [
      "Fingers even.",
      "Taper: \"sisisi\".",
    ] },
    { heading: "Others", items: [
      "Volière: start with a lot of air, like legato; blow down for sound, teeth a bit wider, ne ge, soft jaw. High F# articulation.",
      "Bach E: roll out, support from low, drop the upper body, soft jaw, long moist lips, blow down, tongue flat.",
      "Bach 2: start rolled out; imagine the sound and placement first.",
      "Brahms 1 solo, Firebird, Carmen, Mozart 2nd: support.",
      "Nielsen, Fauré, Dutilleux: 30 minutes each, record, record, record.",
    ] },
  ],
};

export const RECIPE_SHELVES: RecipeShelf[] = [
  { id: "sound", title: "Sound", zh: "声音", recipes: [setup, tone, soft, loud, taper, vibrato] },
  { id: "range", title: "Registers", zh: "音区", recipes: [low, high, notes, connect] },
  { id: "tonguing", title: "Tonguing", zh: "吐音", recipes: [articulation, lowArticulation, flutter] },
  { id: "body", title: "Body", zh: "身体", recipes: [breathing, posture, tension, technique] },
  { id: "routine", title: "Routine and mind", zh: "练习和心态", recipes: [warmup, daily, mindset, pieces] },
  { id: "piccolo", title: "Piccolo", zh: "短笛", recipes: [piccolo] },
];
export const RECIPES: Recipe[] = RECIPE_SHELVES.flatMap(shelf => shelf.recipes);

/** Her own images for a feeling, so a cue in any recipe can be looked up. */
export const GLOSSARY: { cue: string; means: string }[] = [
  { cue: "Wasabi", means: "The open, tingly space behind the nose and up into the head, like after a bite of wasabi. Opens the nasal resonance and lifts the soft palate." },
  { cue: "睡觉的人 (sleeping person)", means: "The jaw as loose as someone asleep: dropped by gravity, molars apart, the ear joint open, the neck soft." },
  { cue: "铅笔贴 (pencil contact)", means: "The lip plate lies along the chin like a pencil, a line of contact, set a little low; not wedged into the crease of the lip." },
  { cue: "Bring the flute to you", means: "The flute comes to the face; the head never leans forward to meet it." },
  { cue: "Roll out", means: "Turn the flute slightly outward so more lower lip is free and the air aims across, not into the hole." },
  { cue: "Back wall", means: "The far side of the embouchure hole. Aim the air there, from far away." },
  { cue: "J shape", means: "Support: the abs descend and then go outward, like the curve of a J. Body long, ribs supported from below." },
  { cue: "Memory foam pillow", means: "The lower lip: soft, puffy and springy, resting on the plate, never stretched thin." },
  { cue: "小鸡嘴 (chick beak)", means: "A small, firm, forward aperture for soft and high playing, and piccolo." },
  { cue: "哭脸 (crying face)", means: "Corners of the mouth down, never a smile. Brings the tongue forward and keeps space in the mouth." },
  { cue: "Grapefruit on the tongue root", means: "Room at the back of the mouth: the tongue root low and out of the way, but not tight." },
  { cue: "Soft boiled egg", means: "The space in the mouth, standing tall rather than wide." },
  { cue: "Badminton (打羽毛球)", means: "Head slightly back as if reaching for the shuttle; the air travels in an arc to the back wall." },
  { cue: "Air in the cheeks", means: "A little air around the molars and in the cheeks, so the face stays passive (potato face)." },
  { cue: "Oceanic air", means: "A big, warm volume of air, not a thin fast stream." },
];

/**
 * Printed handouts she photographed (kept apart, as she asked). Summarised in our own words; the originals are hers
 * to keep. "Lorna's tips": a field guide for preparing the Liebermann Solo Sonata.
 */
export const HANDOUTS: { id: string; title: string; zh: string; source: string; groups: RecipeGroup[] }[] = [
  {
    id: "liebermann-field-guide",
    title: "Preparing a performance",
    zh: "准备演出",
    source: "Lorna's tips, from her field guide to the Liebermann Solo Sonata",
    groups: [
      { heading: "Like climbing a mountain", items: [
        "Want the summit, know what it takes and commit to the date.",
        "Prepare mind and body; be proactive, not reactive. Some risk always stays, and that's fine.",
        "Enjoy being in the mountains.",
        "Technique is coordination and memory. Discipline is faith in action; faith becomes a joyful habit.",
      ] },
      { heading: "A peaceful body and a calm mind (Alexander Technique)", items: [
        "No end-gaining: no grasping at results like \"I have to win\".",
        "Focus on the means: moment-to-moment awareness of the task.",
        "No over-efforting. Build your body map slowly and carefully.",
        "Poise is the right effort in the right place at the right time.",
        "Whatever you practise, you reinforce, so choose well.",
        "Organise around your own spine, not the flute or the music.",
        "Soft neck, wrists and ankles; feet on the floor, soft toes.",
        "No lobster pincers: don't grip or press the keys.",
        "No alligator breaths: don't throw the head back to breathe. Open the lower jaw, the only jaw that moves.",
        "Never grasp physically for notes or breath.",
      ] },
      { heading: "Building accuracy", items: [
        "Begin everything on K, and on \"ha ha ha\".",
        "Write in accidentals at the first mistake.",
        "Play only the outline of the phrase, then colour in the beats gradually (1 and 2, then 1 to 3, then all).",
        "Play with the rhythm to buy time.",
        "Slide rule by note (1234, 2345, 3456) and by group (123 456, then 456 789).",
        "Do these near tempo, in small fast chunks, to build confidence.",
        "Always play at a tempo where you're accurate: build confidence, not fear.",
        "Pick a goal (a page, a movement) at a manageable tempo, and don't speed up until it's secure.",
        "Find and chunk the landmines. Raise the speed in steps (e.g. 126, 138, 144, 152).",
      ] },
      { heading: "Taking care of the sound", items: [
        "Hum and play together to open the resonance; flutter and play to get the air flowing.",
        "Breathe out well to the end of the phrase, so the last note isn't damaged.",
        "Practise catch breaths. Stop completely for each breath and breathe calmly.",
        "Leave the head alone when breathing.",
        "Release and allow: don't force a ff opening, don't pinch quiet high notes.",
        "Find the right \"ha\" for support and the angle of the air.",
        "Mark every breath. Use your back.",
      ] },
      { heading: "Your musical response", items: [
        "Play slowly and ham it up; take time to smell the roses.",
        "Be conversational: show the answering phrases.",
        "Spot the difference: the same passage returns with a different emotional temperature.",
        "React to harmony changes and to changes in harmonic rhythm.",
        "Show foreground and background, like counterpoint.",
        "Give every note and gesture meaning and the right tone of voice (vibrato, vowel, air speed, angle).",
        "Find the pacing of each movement and of the whole piece, and a concept for each movement.",
      ] },
      { heading: "Getting ready to perform", items: [
        "Play the whole piece through weeks ahead, and record run-throughs for pacing and weak spots.",
        "Play for friends: it changes your body, and you learn to deal with it.",
        "A good dress rehearsal in the hall. Know your warm-up.",
        "On the day: practise slowly and mindfully, no testing.",
        "Quiet your nervous system with mental and physical cues; know your cues (e.g. neck, breathe).",
        "Remember why you play: to express, not to impress. Remember what you want to say, moment to moment.",
        "Choose courage and surrender. Don't fear perfection; you'll never reach it (after Dalí). Enjoy!",
      ] },
      { heading: "Worked examples", items: [
        "Fast passage: outline, then slide rule, then colour in.",
        "Slow movement: play the returning passages back to back and respond to how each one feels (melancholy, lost, anguished).",
        "High quiet notes: no pinching, accurate angles and air speed.",
        "High F#: practise cracking it to learn how easily it speaks; play it from the D harmonic with an easy diminuendo to find the air speed, angle and pressure; then on a gentle \"ha\". Release and allow.",
        "Conversational phrases: you never step into the same river twice, so let tone and expression develop as phrases return. Same figure, different meaning.",
        "Four ways through a hard passage: every note on \"ha\" to learn it calmly with good tone; then a K on top of the ha; then the outline only, for shape and direction; then ham it up with extreme rubato to build the story, without the stimulus of speed.",
      ] },
    ],
  },
];

/** A studio page to practise a recipe in (Nov 25). */
export type RecipeTool = { label: string; zh: string; href: string };
const LONG: RecipeTool = { label: "Long tones", zh: "长音", href: "/flute-studio/exercises/long-tones" };
/** Long tones opened set up for one recipe: an exercise and/or a dynamic shape (LongToneStudio reads both from the URL). */
const longTones = (setup: string, en: string, zh: string): RecipeTool => ({ label: `Long tones, ${en}`, zh: `长音，${zh}`, href: `/flute-studio/exercises/long-tones?${setup}` });
const LONG_SOFT = longTones("dynamics=soft", "soft", "弱奏");
const LONG_LOUD = longTones("dynamics=loud", "loud", "强奏");
const LONG_DIM = longTones("dynamics=diminuendo", "diminuendo", "渐弱");
const LONG_OCTAVES = longTones("exercise=octaves", "octave slurs", "八度连音");
const LONG_HARMONICS = longTones("exercise=harmonics", "harmonics", "泛音");
const LONG_MOYSE = longTones("exercise=sonorite", "Moyse", "莫伊斯");
const SCALES: RecipeTool = { label: "Scale Studio", zh: "音阶工作室", href: "/flute-studio/exercises/scales" };
const DAILY: RecipeTool = { label: "Daily exercises", zh: "每日练习", href: "/flute-studio/exercises/daily" };
const BREATH: RecipeTool = { label: "Breathing Lab", zh: "呼吸实验室", href: "/flute-studio/breathing" };
const BODY: RecipeTool = { label: "Body & embouchure", zh: "身体与嘴型", href: "/flute-studio/embouchure" };
const FINGERS: RecipeTool = { label: "Fingering chart", zh: "指法表", href: "/flute-studio/fingerings" };
const TRILLS: RecipeTool = { label: "Trill chart", zh: "颤音指法表", href: "/flute-studio/trills" };
const TRICKY: RecipeTool = { label: "Tricky bits", zh: "精练小节", href: "/flute-studio/tricky-bits" };
const PITCH: RecipeTool = { label: "Pitch tendency test", zh: "音准测试", href: "/flute-studio/tools/tendency" };
const RHYTHM: RecipeTool = { label: "Rhythm drills", zh: "节奏训练", href: "/flute-studio/rhythm-drills" };
const MOCK: RecipeTool = { label: "Mock audition", zh: "模拟考试", href: "/flute-studio/practice/mock" };

/** Where in the studio each recipe can be practised, shown under Practise. Recipes not listed have none. */
export const RECIPE_TOOLS: Record<string, RecipeTool[]> = {
  setup: [BODY, LONG],
  "low-notes": [LONG, BODY],
  "low-articulation": [DAILY, SCALES],
  "high-notes": [LONG_HARMONICS, FINGERS],
  soft: [LONG_SOFT],
  loud: [LONG_LOUD],
  taper: [LONG_DIM],
  connect: [LONG_OCTAVES, SCALES],
  articulation: [DAILY, RHYTHM],
  vibrato: [LONG],
  tone: [LONG_MOYSE, PITCH],
  breathing: [BREATH],
  posture: [BODY],
  technique: [SCALES, TRILLS, TRICKY],
  tension: [BREATH, BODY],
  "note-by-note": [FINGERS, PITCH],
  "before-playing": [BREATH, LONG],
  daily: [LONG, SCALES, DAILY],
  pieces: [TRICKY, MOCK],
  mindset: [MOCK],
};
