/**
 * Make my warm-up (Dec 3): a small numbered book picked from exercises the studio already has. No AI: a focus decides
 * how many of each kind, and a seed picks which ones, so the same day and focus always give the same book and Shuffle
 * gives a new one.
 *
 * Balanced is the order a lesson warm-up runs in: a breath, a long tone, a few scales and an arpeggio, a melody, then
 * one essential exercise from a book (Taffanel, Reichert, Moyse).
 */
import melodies from "../../../content/melodies.json";
import {majorKeys} from "../exercises/scales/scale-score";
import {shapePatterns} from "../breathing/shape";

export type WarmUpFocus="balanced"|"tone"|"technique";
export type WarmUpKind="breathing"|"long-tone"|"scale"|"arpeggio"|"melody"|"book";
/** `href` opens the step on its own; `source` is what the one-page warm-up engraves (no source: Breathing Lab, not music). */
export type WarmUpSource={long:string}|{key:string;type:string;form:"scale"|"arpeggio"}|{score:string};
export type WarmUpStep={kind:WarmUpKind;title:string;zhTitle:string;detail:string;zhDetail:string;href:string;source?:WarmUpSource};

/**
 * Dec 7, the warm-up survey (her ask: "do you want a short one or a medium or a long one... what would you like to
 * focus on a little bit more, or just balanced... always from easy to hard... the low register, more articulation").
 * A plan is the survey's answers; it travels in the warm-up page's address so Shuffle keeps the same answers.
 */
export type WarmUpLength="short"|"medium"|"long";
export type WarmUpArea="tone"|"technique"|"melody"|"articulation";
export type WarmUpRegister="whole"|"low"|"high";
export type WarmUpPlan={length:WarmUpLength;areas:WarmUpArea[];register:WarmUpRegister;breathing:boolean};
export const WARM_UP_AREAS:WarmUpArea[]=["tone","technique","melody","articulation"];
export const DEFAULT_PLAN:WarmUpPlan={length:"medium",areas:[],register:"whole",breathing:true};

/** How many music exercises each length holds (breathing comes on top), and about how long it takes. */
export const LENGTHS:Record<WarmUpLength,{steps:number;minutes:number}>={short:{steps:4,minutes:10},medium:{steps:6,minutes:20},long:{steps:10,minutes:35}};
/** A balanced warm-up of each length, in the order it is played. */
const BASE:Record<WarmUpLength,Partial<Record<WarmUpKind,number>>>={
  short:{"long-tone":1,scale:1,arpeggio:1,melody:1},
  medium:{"long-tone":1,scale:2,arpeggio:1,melody:1,book:1},
  long:{"long-tone":2,scale:3,arpeggio:2,melody:2,book:1},
};
/** What each focus asks for more of. Articulation is the book exercises (Taffanel, Reichert) plus tongued scales. */
const AREA_KINDS:Record<WarmUpArea,WarmUpKind[]>={tone:["long-tone"],technique:["scale","arpeggio"],melody:["melody"],articulation:["book","scale"]};
const ORDER:WarmUpKind[]=["breathing","long-tone","scale","arpeggio","melody","book"];

/** The recipe for a plan: the balanced base, more of each chosen focus, then trimmed back to the length's size by
 *  taking from what was not chosen. A warm-up always keeps one long tone to open with. */
export function planRecipe(plan:WarmUpPlan):[WarmUpKind,number][]{
  const counts:Partial<Record<WarmUpKind,number>>={...BASE[plan.length]};
  const target=LENGTHS[plan.length].steps,extra=plan.length==="long"?2:1;
  const wanted=new Set(plan.areas.flatMap(area=>AREA_KINDS[area]));
  for(const area of plan.areas){const kinds=AREA_KINDS[area];for(let i=0;i<extra;i++){const kind=kinds[i%kinds.length];counts[kind]=(counts[kind]??0)+1}}
  const total=()=>Object.values(counts).reduce((sum,n)=>sum+(n??0),0);
  // Take from the largest unchosen kind first, then from chosen ones, never the opening long tone.
  const trimmable=(kind:WarmUpKind)=>(counts[kind]??0)>(kind==="long-tone"?1:0);
  while(total()>target){
    const pool=ORDER.filter(kind=>trimmable(kind)&&!wanted.has(kind));
    const from=(pool.length?pool:ORDER.filter(trimmable)).sort((a,b)=>(counts[b]??0)-(counts[a]??0))[0];
    if(!from)break;counts[from]=(counts[from]??0)-1;
  }
  return [...(plan.breathing?[["breathing",1] as [WarmUpKind,number]]:[]),...ORDER.filter(kind=>kind!=="breathing"&&(counts[kind]??0)>0).map(kind=>[kind,counts[kind]!] as [WarmUpKind,number])];
}

/** Reads a plan from the warm-up page's address. Old links (?focus=tone) still open the matching plan. */
export function readPlan(params:{get:(name:string)=>string|null}):WarmUpPlan{
  const old=params.get("focus");
  const length=(["short","medium","long"] as const).find(v=>v===params.get("length"))??DEFAULT_PLAN.length;
  const areas=old==="tone"?["tone","melody"] as WarmUpArea[]:old==="technique"?["technique"] as WarmUpArea[]:(params.get("areas")??"").split(",").filter((v):v is WarmUpArea=>(WARM_UP_AREAS as string[]).includes(v));
  const register=(["whole","low","high"] as const).find(v=>v===params.get("register"))??"whole";
  return {length,areas,register,breathing:params.get("breath")!=="0"};
}
export const planQuery=(plan:WarmUpPlan,seed:number)=>`length=${plan.length}${plan.areas.length?`&areas=${plan.areas.join(",")}`:""}${plan.register!=="whole"?`&register=${plan.register}`:""}${plan.breathing?"":"&breath=0"}&seed=${seed}`;
export const planKey=(plan:WarmUpPlan)=>`${plan.length}-${plan.areas.join("+")||"balanced"}-${plan.register}-${plan.breathing?1:0}`;

/** A small seeded random (mulberry32): the same seed always picks the same steps. */
function random(seed:number){let a=seed>>>0;return()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
/** `count` different items, in a random order. */
function pick<T>(items:readonly T[],count:number,next:()=>number):T[]{
  const pool=[...items],out:T[]=[];
  while(out.length<count&&pool.length)out.push(pool.splice(Math.floor(next()*pool.length),1)[0]);
  return out;
}

/** Long tones, easiest first: plain held notes, Moyse's half steps, octave slurs, then harmonics. */
const LONG_TONES=[
  {id:"held",title:"Long tones",zhTitle:"长音",detail:"Held notes, soft to loud and back",zhDetail:"渐强再渐弱的长音"},
  {id:"sonorite",title:"Long tones · De la sonorité",zhTitle:"长音 · 《音色练习》",detail:"Moyse, down by half steps",zhDetail:"莫伊斯，半音下行"},
  {id:"octaves",title:"Octave slurs",zhTitle:"八度连音",detail:"Same fingering, up an octave",zhDetail:"同一指法，上一个八度"},
  {id:"harmonics",title:"Harmonics",zhTitle:"泛音",detail:"Up the harmonic series",zhDetail:"沿泛音列上行"},
];
/** Tone focus leans on the Moyse book, so its exercise comes from there. */
const BOOK_STEPS={
  any:[
    {title:"Taffanel & Gaubert No. 4",zhTitle:"塔法内尔与戈贝尔 第 4 首",detail:"17 Daily Exercises",zhDetail:"17 首每日练习",href:"/flute-studio/music/taffanel-gaubert-17-no-04",score:"/music/taffanel-gaubert/no-04.musicxml"},
    ...[1,2,3,4,5,6,7].map(n=>({title:`Reichert No. ${n}`,zhTitle:`赖歇特 第 ${n} 首`,detail:"7 Daily Exercises, Op. 5",zhDetail:"7 首每日练习，作品 5",href:`/flute-studio/music/reichert-op-5-no-0${n}`,score:`/music/reichert-op-5/no-0${n}.musicxml`})),
  ],
  tone:[
    {title:"Wedge",zhTitle:"楔形练习",detail:"Moyse, De la sonorité",zhDetail:"莫伊斯《音色练习》",href:"/flute-studio/exercises/daily?melody=moyse-wedge",score:"/melodies/moyse-wedge.musicxml"},
    {title:"Fullness of tone",zhTitle:"饱满的音色",detail:"Moyse, De la sonorité",zhDetail:"莫伊斯《音色练习》",href:"/flute-studio/exercises/daily?melody=moyse-fullness-of-tone",score:"/melodies/moyse-fullness-of-tone.musicxml"},
  ],
};
/** Minor keys by the names players use (F♯ minor, never G♭ minor); Scale Studio spells the notes the same way. */
const MINOR_NAME:Record<string,string>={Db:"C♯",Gb:"F♯",Ab:"G♯"};
const SCALE_TYPES=[
  {id:"major",en:"major",zh:"大调"},
  {id:"natural",en:"natural minor",zh:"自然小调"},
  {id:"harmonic",en:"harmonic minor",zh:"和声小调"},
  {id:"melodic",en:"melodic minor",zh:"旋律小调"},
];

/** Keys whose tonic sits low on the flute (C to E), for a low-register warm-up's one-octave scales. */
const LOW_TONICS=new Set([0,1,2,3,4]);
const typeRank=(id:string)=>SCALE_TYPES.findIndex(type=>type.id===id);
const keyRank=(id:string)=>Math.abs(majorKeys.find(key=>key.id===id)?.fifths??0);

export function makeWarmUp(planOrFocus:WarmUpPlan|WarmUpFocus,seed:number):WarmUpStep[]{
  const plan:WarmUpPlan=typeof planOrFocus==="string"?{...DEFAULT_PLAN,areas:planOrFocus==="tone"?["tone","melody"]:planOrFocus==="technique"?["technique"]:[]}:planOrFocus;
  const next=random(seed*7919+[...planKey(plan)].reduce((sum,c)=>sum*31+c.charCodeAt(0)>>>0,7));
  const recipe=planRecipe(plan);
  // Keys are shared by scales and arpeggios, so one warm-up never asks for the same key twice.
  const keyCount=recipe.filter(([kind])=>kind==="scale"||kind==="arpeggio").reduce((sum,[,n])=>sum+n,0);
  const keyPool=plan.register==="low"?majorKeys.filter(key=>LOW_TONICS.has(key.pc)):majorKeys;
  const keys=pick(keyPool.length>=keyCount?keyPool:majorKeys,keyCount,next);
  const steps:WarmUpStep[]=[];
  for(const [kind,count] of recipe){
    if(kind==="breathing")for(const p of pick(shapePatterns,count,next))steps.push({kind,title:`Breathing · ${p.name}`,zhTitle:`呼吸 · ${p.nameZh}`,detail:p.detail,zhDetail:p.detailZh||p.detail,href:`/flute-studio/breathing?pattern=${p.id}`});
    if(kind==="long-tone")for(const t of pick(LONG_TONES,count,next).sort((a,b)=>LONG_TONES.indexOf(a)-LONG_TONES.indexOf(b)))steps.push({kind,...t,href:`/flute-studio/exercises/long-tones?exercise=${t.id}`,source:{long:t.id}});
    if(kind==="scale"||kind==="arpeggio"){const made:WarmUpStep[]=[];for(const key of keys.splice(0,count)){
      // Scales mix major and minor; arpeggios stay major or harmonic minor, the two a lesson asks for first.
      const type=kind==="scale"?SCALE_TYPES[Math.floor(next()*SCALE_TYPES.length)]:SCALE_TYPES[next()<.5?0:2];
      const word=kind==="scale"?["scale","音阶"]:["arpeggio","琶音"];
      const name=type.id==="major"?key.label:MINOR_NAME[key.id]??key.label;
      made.push({kind,title:`${name} ${type.en} ${word[0]}`,zhTitle:`${name} ${type.zh}${word[1]}`,detail:"Scale Studio",zhDetail:"音阶工作室",href:`/flute-studio/exercises/scales?key=${key.id}&type=${type.id}&form=${kind}`,source:{key:key.id,type:type.id,form:kind}});
    }
    // Easy to hard: major before minor (natural, harmonic, then melodic), and fewer sharps or flats first.
    const rank=(step:WarmUpStep)=>{const src=step.source as {key:string;type:string};return typeRank(src.type)*10+keyRank(src.key)};
    steps.push(...made.sort((a,b)=>rank(a)-rank(b)));}
    if(kind==="melody")for(const m of pick(melodies.filter(entry=>!("bookId" in entry)),count,next))steps.push({kind,title:m.title,zhTitle:m.title,detail:`${m.composer} · Melody lab`,zhDetail:`${m.composer} · 旋律练习`,href:`/flute-studio/exercises/daily?melody=${m.id}`,source:{score:m.scorePath}});
    // A tone-only warm-up takes its book exercise from Moyse; otherwise Taffanel and Reichert, lower numbers first.
    const toneOnly=plan.areas.length>0&&plan.areas.every(area=>area==="tone"||area==="melody");
    const books=toneOnly?BOOK_STEPS.tone:BOOK_STEPS.any;
    if(kind==="book")for(const b of pick(books,count,next).sort((a,b)=>books.indexOf(a)-books.indexOf(b)))steps.push({kind,...b,source:{score:b.score}});
  }
  return steps;
}
