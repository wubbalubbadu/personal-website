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

/** Draw one pattern over every pitched note, in order, after keys are filtered. */
export function applyArticulation(xml,id){
  const choice=TAFFANEL_ARTICULATIONS.find(a=>a.id===id);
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
