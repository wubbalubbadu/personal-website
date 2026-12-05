/**
 * Articulation patterns for exercises printed without slurs, where the book
 * asks you to play the whole thing in one pattern at a time (Taffanel &
 * Gaubert No. 4). Each pattern covers eight notes and repeats.
 * "(" starts a slur, ")" ends it, "-" sits inside one, "." is tongued
 * (printed with a dot, as in the book's chart).
 */
export const TAFFANEL_ARTICULATIONS=[
  // The page as printed, for players who bring their own articulation (Nov 20).
  {id:"none",pattern:null,en:"No marks, the notes as printed",zh:"不加记号，照原谱"},
  {id:"1",pattern:"(------)",en:"Slur all 8",zh:"八个音连在一起"},
  {id:"2",pattern:"(--)(--)",en:"Slur 4, slur 4",zh:"四个一连"},
  {id:"3",pattern:".(-).(-)",en:"Tongue 1, slur 3",zh:"吐一，连三"},
  {id:"4",pattern:"(-).(-).",en:"Slur 3, tongue 1",zh:"连三，吐一"},
  {id:"5",pattern:"()..()..",en:"Slur 2, tongue 2",zh:"连二，吐二"},
  {id:"6",pattern:"..()..()",en:"Tongue 2, slur 2",zh:"吐二，连二"},
  {id:"7",pattern:".()..().",en:"Tongue 1, slur 2, tongue 1",zh:"吐一，连二，吐一"},
  // Offset pairs: after the very first note, every slur crosses into the next group.
  {id:"8",pattern:".()()()(",offset:true,en:"Tongue 1, then slurred pairs across the beat",zh:"先吐一个，之后两两连，跨过拍子"},
];

/** Draw one pattern over every pitched note, in order, after keys are filtered.
 * id "random" (Dec 4): each key gets its own pattern from 1 to 8, drawn from `seed`; a new seed shuffles again.
 * A key is a run of measures with the same id attribute (keySections.js keeps them). */
export function applyArticulation(xml,id,seed=0){
  if(id!=="random")return markNotes(xml,TAFFANEL_ARTICULATIONS.find(a=>a.id===id));
  const numbered=TAFFANEL_ARTICULATIONS.filter(a=>a.pattern);
  let previous=null;
  const runs=[];
  for(const m of xml.matchAll(/<measure\b[^>]*>[\s\S]*?<\/measure>/g)){
    const mid=m[0].match(/\bid="([^"]+)"/)?.[1]??"";
    if(mid!==previous||!runs.length){runs.push({start:m.index,end:m.index+m[0].length});previous=mid}
    else runs[runs.length-1].end=m.index+m[0].length;
  }
  if(!runs.length)return xml;
  // Small seeded generator, so the same seed draws the same patterns (the score re-renders without reshuffling).
  let state=(seed*2654435761)>>>0||1;
  const next=()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return(state>>>0)/4294967296};
  let out="",at=0,last=-1;
  for(const run of runs){
    // Never the same pattern twice in a row, so neighbouring keys always change.
    let pick=Math.floor(next()*numbered.length);
    if(pick===last)pick=(pick+1+Math.floor(next()*(numbered.length-1)))%numbered.length;
    last=pick;
    out+=xml.slice(at,run.start)+markNotes(xml.slice(run.start,run.end),numbered[pick]);
    at=run.end;
  }
  return out+xml.slice(at);
}

function markNotes(xml,choice){
  if(!choice?.pattern)return xml;
  const notes=[...xml.matchAll(/<note\b[^>]*>[\s\S]*?<\/note>/g)].filter(m=>!m[0].includes("<rest"));
  const marks=notes.map((_,i)=>{
    let mark=choice.pattern[i%8];
    if(choice.offset&&i>0&&i%8===0)mark=")";
    return mark;
  });
  // The last group can be short (the final bar): close a slur still open on the last note, or drop it.
  let open=-1;
  marks.forEach((m,i)=>{if(m==="(")open=i;else if(m===")")open=-1});
  if(open>=0){
    if(open<marks.length-1)marks[marks.length-1]=")";
    else marks[open]=".";
  }
  let index=0;
  return xml.replace(/<note\b[^>]*>[\s\S]*?<\/note>/g,note=>{
    if(note.includes("<rest"))return note;
    const mark=marks[index++];
    const inner=mark==="("?'<slur type="start" number="1"/>':mark===")"?'<slur type="stop" number="1"/>':mark==="."?"<articulations><staccato/></articulations>":"";
    return inner?note.replace(/<\/note>$/,`<notations>${inner}</notations></note>`):note;
  });
}
