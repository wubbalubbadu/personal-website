import type {ResourceIconName} from "./components/ResourceIcon";

/**
 * The Learn tab's pages. Shared by the Learn page and the desktop rail,
 * which lists them when it is open.
 */
export type LearnPage = {
  key: string;
  href: string;
  en: string;
  zh: string;
  enDetail: string;
  zhDetail: string;
  icon: ResourceIconName;
};

/** Pages left out of the Learn tab and rail for now. The page itself still works at its address. */
const HIDDEN = new Set(["recipes"]); // Recipe book hidden for the Dec 7 demo (Dec 2)

const ALL_LEARN_PAGES: readonly LearnPage[] = [
  {
    key: "theory", href: "/flute-studio/theory", en: "Theory lessons", zh: "乐理课",
    enDetail: "Learn to read staff music through little games.",
    zhDetail: "通过小游戏学看五线谱。", icon: "theory",
  },
  {
    key: "recipes", href: "/flute-studio/recipes", en: "Recipe book", zh: "配方本",
    enDetail: "My lesson notes, sorted by what you want to play.",
    zhDetail: "我的上课笔记，按你想吹好的东西整理。", icon: "recipes",
  },
  {
    key: "rhythm-drills", href: "/flute-studio/rhythm-drills", en: "Rhythm drills", zh: "节奏训练",
    enDetail: "Tap rhythms at Easy, Medium or Hard, with real bars from the Library.",
    zhDetail: "简单、中等、困难三个难度的节奏，还有曲库里的真实小节。", icon: "rhythm",
  },
  {
    key: "fingerings",
    href: "/flute-studio/fingerings",
    en: "Fingering chart",
    zh: "指法表",
    enDetail: "Every fingering from low B up, with alternates.",
    zhDetail: "全音域指法，附替代指法。",
    icon: "fingerings",
  },
  {
    key: "trills",
    href: "/flute-studio/trills",
    en: "Trill chart",
    zh: "颤音指法表",
    enDetail: "Trill fingerings for four octaves, with the moving keys shown.",
    zhDetail: "四个八度的颤音指法，标出要动的键。",
    icon: "trills",
  },
  {
    key: "embouchure",
    href: "/flute-studio/embouchure",
    en: "Body & embouchure",
    zh: "身体与嘴型",
    enDetail: "A 3D look at posture, air and the lips, from low notes to high.",
    zhDetail: "用 3D 模型看姿势、气息和嘴型。",
    icon: "embouchure",
  },
  {
    key: "roadmap",
    href: "/flute-studio/roadmap",
    en: "Technique roadmap",
    zh: "技巧路线图",
    enDetail: "Every flute skill on one map, and what each one builds on.",
    zhDetail: "所有长笛技巧一张图，先学什么一目了然。",
    icon: "roadmap",
  },
];

export const LEARN_PAGES: readonly LearnPage[] = ALL_LEARN_PAGES.filter(page => !HIDDEN.has(page.key));
