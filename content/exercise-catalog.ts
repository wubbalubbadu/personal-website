/**
 * The one list of exercises in the studio.
 *
 * The Exercises hub and the Library's "Exercise" category used to keep
 * separate hand-written lists, which drifted: the hub advertised four
 * different scale rows and "Long Tones", the Library knew about one "Scale
 * Studio" and a "Long-tone Ladder", and neither agreed on what existed.
 * The Exercises hub renders this array, so an exercise is added, renamed,
 * or shipped exactly once.
 *
 * `focus` is what the hub groups and colours by. An entry with no `href`
 * is not built yet and renders as "Coming soon".
 */
export const exerciseFocuses=["technique","tone","breathing","articulation"] as const;
export type ExerciseFocus=typeof exerciseFocuses[number];

export type ExerciseEntry={
  id:string;
  focus:ExerciseFocus;
  title:string;
  zhTitle:string;
  /** The one-line subtitle in the hub — what the exercise is, not how long it takes. */
  detail:string;
  zhDetail:string;
  href:string|null;
  minutes:number;
  difficulty:"beginner"|"early-intermediate"|"intermediate"|"advanced";
  key:string;
  description:string;
  techniques:string[];
  /** Exercises that are a page rather than a score have no printable part. */
  scorePath?:string|null;
};

export const exerciseCatalog:readonly ExerciseEntry[]=[
  {
    id:"scale-studio",
    focus:"technique",
    title:"Scale Studio",
    zhTitle:"音阶工作室",
    detail:"Unlike a printed scale book, build any scale any way you like.",
    zhDetail:"不用照着音阶书练，音阶随你搭配。",
    href:"/flute-studio/exercises/scales",
    minutes:10,
    difficulty:"beginner",
    key:"Any key",
    description:"Major, minor, chromatic, whole-tone, diminished and augmented scales, as scales, arpeggios, seconds, thirds or fourths, across four flute ranges.",
    techniques:["scales","articulation","range"],
  },
  {
    id:"long-tones",
    focus:"tone",
    title:"Long tones",
    zhTitle:"长音",
    detail:"We track your pitch and record your tendencies.",
    zhDetail:"实时看音准，记录你的音准倾向。",
    href:"/flute-studio/exercises/long-tones",
    minutes:8,
    difficulty:"beginner",
    key:"C major",
    description:"Held notes, Moyse's De la sonorité, octave slurs, harmonics and pitch bends, in any dynamic shape, with a meter for how long you hold.",
    techniques:["tone","air support","intonation"],
  },
  {
    id:"melodies",
    focus:"tone",
    title:"Daily exercises",
    zhTitle:"每日练习",
    detail:"Famous melodies and technique, in every key.",
    zhDetail:"经典旋律和技巧练习，每个调都练。",
    href:"/flute-studio/exercises/daily",
    minutes:8,
    difficulty:"intermediate",
    key:"All keys",
    description:"Short melodies by Prokofiev and Copland, each shown moving up by half steps through every key the flute can play.",
    techniques:["tone","phrasing","keys"],
  },
  {
    id:"extended-techniques",
    focus:"tone",
    title:"Extended Techniques",
    zhTitle:"特殊技巧",
    detail:"The unusual sounds a flute can make.",
    zhDetail:"长笛的各种特殊音色。",
    href:null,
    minutes:10,
    difficulty:"advanced",
    key:"Any key",
    description:"Flutter tonguing, harmonic series work, and singing while playing.",
    techniques:["flutter","harmonics","colour"],
  },
  {
    id:"breathing-lab",
    focus:"breathing",
    title:"Breathing Lab",
    zhTitle:"呼吸实验室",
    detail:"Guided breathing at a pace you set.",
    zhDetail:"跟着引导练呼吸，快慢自己定。",
    href:"/flute-studio/breathing",
    minutes:6,
    difficulty:"beginner",
    key:"No key",
    description:"Timed breathing sequences with a body view, for support and air control.",
    techniques:["breathing","air support"],
    scorePath:null,
  },
  {
    id:"tonguing-drills",
    focus:"articulation",
    title:"Tonguing Drills",
    zhTitle:"吐音练习",
    detail:"Drills for clean, fast tonguing.",
    zhDetail:"练干净、快速的吐音。",
    href:null,
    minutes:10,
    difficulty:"early-intermediate",
    key:"Any key",
    description:"Speed and evenness drills for single, double, and triple tonguing.",
    techniques:["articulation","tonguing","speed"],
  },
];
