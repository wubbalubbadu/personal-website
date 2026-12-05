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

/** How many of each kind, in the order they are played. */
export const WARM_UP_RECIPES:Record<WarmUpFocus,[WarmUpKind,number][]>={
  balanced:[["breathing",1],["long-tone",1],["scale",3],["arpeggio",1],["melody",1],["book",1]],
  tone:[["breathing",1],["long-tone",2],["scale",1],["melody",2],["book",1]],
  technique:[["breathing",1],["long-tone",1],["scale",4],["arpeggio",2],["book",1]],
};

/** A small seeded random (mulberry32): the same seed always picks the same steps. */
function random(seed:number){let a=seed>>>0;return()=>{a=a+0x6D2B79F5>>>0;let t=a;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
/** `count` different items, in a random order. */
function pick<T>(items:readonly T[],count:number,next:()=>number):T[]{
  const pool=[...items],out:T[]=[];
  while(out.length<count&&pool.length)out.push(pool.splice(Math.floor(next()*pool.length),1)[0]);
  return out;
}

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

export function makeWarmUp(focus:WarmUpFocus,seed:number):WarmUpStep[]{
  const next=random(seed*7919+["balanced","tone","technique"].indexOf(focus));
  // Keys are shared by scales and arpeggios, so one book never asks for the same key twice.
  const recipe=WARM_UP_RECIPES[focus];
  const keyCount=recipe.filter(([kind])=>kind==="scale"||kind==="arpeggio").reduce((sum,[,n])=>sum+n,0);
  const keys=pick(majorKeys,keyCount,next);
  const steps:WarmUpStep[]=[];
  for(const [kind,count] of recipe){
    if(kind==="breathing")for(const p of pick(shapePatterns,count,next))steps.push({kind,title:`Breathing · ${p.name}`,zhTitle:`呼吸 · ${p.nameZh}`,detail:p.detail,zhDetail:p.detailZh||p.detail,href:`/flute-studio/breathing?pattern=${p.id}`});
    if(kind==="long-tone")for(const t of pick(LONG_TONES,count,next))steps.push({kind,...t,href:`/flute-studio/exercises/long-tones?exercise=${t.id}`,source:{long:t.id}});
    if(kind==="scale"||kind==="arpeggio")for(const key of keys.splice(0,count)){
      // Scales mix major and minor; arpeggios stay major or harmonic minor, the two a lesson asks for first.
      const type=kind==="scale"?SCALE_TYPES[Math.floor(next()*SCALE_TYPES.length)]:SCALE_TYPES[next()<.5?0:2];
      const word=kind==="scale"?["scale","音阶"]:["arpeggio","琶音"];
      const name=type.id==="major"?key.label:MINOR_NAME[key.id]??key.label;
      steps.push({kind,title:`${name} ${type.en} ${word[0]}`,zhTitle:`${name} ${type.zh}${word[1]}`,detail:"Scale Studio",zhDetail:"音阶工作室",href:`/flute-studio/exercises/scales?key=${key.id}&type=${type.id}&form=${kind}`,source:{key:key.id,type:type.id,form:kind}});
    }
    if(kind==="melody")for(const m of pick(melodies.filter(entry=>!("bookId" in entry)),count,next))steps.push({kind,title:m.title,zhTitle:m.title,detail:`${m.composer} · Melody lab`,zhDetail:`${m.composer} · 旋律练习`,href:`/flute-studio/exercises/daily?melody=${m.id}`,source:{score:m.scorePath}});
    if(kind==="book")for(const b of pick(focus==="tone"?BOOK_STEPS.tone:BOOK_STEPS.any,count,next))steps.push({kind,...b,source:{score:b.score}});
  }
  return steps;
}
