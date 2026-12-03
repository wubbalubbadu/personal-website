/**
 * A breath in pieces (Dec 3). One round of a breathing pattern is a list of segments: a smooth breath in, a few
 * short sips, a hold, a long breath out, or the breath out in pulses. Each segment moves the lungs from one level to
 * another (0 empty, 1 full) over some beats. Breathing Lab draws the line, fills the lungs and plays its cues from
 * this, so a pattern like "three sips in, one long breath out" can be seen and followed, not only read.
 *
 * The five older patterns (timing.ts) are one in, an optional hold, one out, built from the same counts, so their
 * timing is unchanged. The newer ones split the in or the out into pieces.
 */
import {counts,patterns as basePatterns,type Pattern as BasePattern} from './timing';

export type Piece='in'|'sip'|'hold'|'out'|'puff';
export type Segment={piece:Piece;beats:number;from:number;to:number};
export type Phase='Inhale'|'Hold'|'Exhale';
export type ShapePattern=BasePattern|'sips'|'pulses'|'box';
export type ShapeSettings={pattern:ShapePattern;inhale:number;exhale:number;hold:number};

export const SIPS=3,PULSES=4;

/** Every pattern, in the order Breathing Lab lists them, with the counts it starts from when chosen. */
export const shapePatterns:{id:ShapePattern;name:string;nameZh:string;detail:string;detailZh:string;start:{inhale:number;hold:number;exhale:number}}[]=[
  ...basePatterns.map(p=>({id:p.id as ShapePattern,name:p.name,nameZh:p.nameZh,detail:p.detail,detailZh:'',start:{inhale:p.id==='even'?6:8,hold:0,exhale:p.id==='even'?6:8}})),
  {id:'sips',name:'Three sips in',nameZh:'三次小口吸气',detail:'Three small sips, then one long, easy breath out.',detailZh:'分三次小口吸气，再一次长长地呼出。',start:{inhale:3,hold:0,exhale:8}},
  {id:'pulses',name:'Out in pulses',nameZh:'分段呼气',detail:'One full breath in, then let it out in four small pushes, like tonguing on air.',detailZh:'吸满一口气，再分四次轻推呼出，像用气吐音。',start:{inhale:4,hold:0,exhale:8}},
  {id:'box',name:'Box breathing',nameZh:'方块呼吸',detail:'In, hold, out, hold, all the same length. Calming before you play.',detailZh:'吸、停、呼、停，每段一样长。上台前让自己平静下来。',start:{inhale:4,hold:4,exhale:4}},
];
export const patternInfo=(id:ShapePattern)=>shapePatterns.find(p=>p.id===id)!;

/** Patterns that count through eight changing rounds and then end. The rest repeat until Stop. */
export const changes=(id:ShapePattern)=>id==='refill'||id==='sustain'||id==='ratio'||id==='expand';

/** One round's segments. */
export function roundSegments(s:ShapeSettings,round:number):Segment[]{
  if(s.pattern==='sips'){
    const each=s.inhale/SIPS;
    return [...Array.from({length:SIPS},(_,i)=>({piece:'sip' as Piece,beats:each,from:i/SIPS,to:(i+1)/SIPS})),
      ...(s.hold>0?[{piece:'hold' as Piece,beats:s.hold,from:1,to:1}]:[]),
      {piece:'out',beats:s.exhale,from:1,to:0}];
  }
  if(s.pattern==='pulses'){
    const each=s.exhale/PULSES;
    return [{piece:'in',beats:s.inhale,from:0,to:1},
      ...(s.hold>0?[{piece:'hold' as Piece,beats:s.hold,from:1,to:1}]:[]),
      ...Array.from({length:PULSES},(_,i)=>({piece:'puff' as Piece,beats:each,from:1-i/PULSES,to:1-(i+1)/PULSES}))];
  }
  if(s.pattern==='box'){
    const hold=s.hold>0?s.hold:s.inhale;
    return [{piece:'in',beats:s.inhale,from:0,to:1},{piece:'hold',beats:hold,from:1,to:1},{piece:'out',beats:s.exhale,from:1,to:0},{piece:'hold',beats:hold,from:0,to:0}];
  }
  const c=counts({...s,pattern:s.pattern},round);
  return [{piece:'in',beats:c.inhale,from:0,to:1},...(c.hold>0?[{piece:'hold' as Piece,beats:c.hold,from:1,to:1}]:[]),{piece:'out',beats:c.exhale,from:1,to:0}];
}

const total=(segments:Segment[])=>segments.reduce((sum,seg)=>sum+seg.beats,0);
export const roundBeats=(s:ShapeSettings,round:number)=>total(roundSegments(s,round));

/** A changing pattern runs eight rounds, then ends; the others never end. */
export const ROUNDS=8;
export function lengthInBeats(s:ShapeSettings){
  return changes(s.pattern)?Array.from({length:ROUNDS},(_,i)=>roundBeats(s,i)).reduce((a,b)=>a+b,0):Infinity;
}

const ease=(u:number)=>(1-Math.cos(Math.PI*Math.max(0,Math.min(1,u))))/2;
/** How far through its move a segment is at progress u: smooth for a breath, quick then still for a sip or a pulse. */
function moved(piece:Piece,u:number){
  if(piece==='sip')return ease(u/.55);
  if(piece==='puff')return ease(u/.4);
  return ease(u);
}
export const phaseOf=(piece:Piece):Phase=>piece==='in'||piece==='sip'?'Inhale':piece==='hold'?'Hold':'Exhale';

export type ShapeSample={round:number;index:number;segment:Segment;segments:Segment[];progress:number;fullness:number;phase:Phase;
  /** The beat being counted inside the phase (1-based) and how many beats the phase has. */
  beat:number;phaseBeats:number;
  /** Which sip or pulse of how many (0 when the segment is not one of several). */
  part:number;parts:number;
  /** Beat at which this segment started. */
  startedAt:number};

/** Where in the pattern `beats` falls. Rounds keep counting past eight for repeating patterns. */
export function shapeAt(beats:number,s:ShapeSettings):ShapeSample{
  let round=0,left=Math.max(0,beats),startedAt=0;
  // Changing patterns repeat every eight rounds, so jump whole cycles first.
  const cycle=Array.from({length:changes(s.pattern)?ROUNDS:1},(_,i)=>roundBeats(s,i)).reduce((a,b)=>a+b,0);
  if(cycle>0&&left>=cycle){const skip=Math.floor(left/cycle);round=skip*(changes(s.pattern)?ROUNDS:1);left-=skip*cycle;startedAt+=skip*cycle}
  let segments=roundSegments(s,round);
  while(left>=total(segments)){left-=total(segments);startedAt+=total(segments);round++;segments=roundSegments(s,round)}
  let index=0;
  while(index<segments.length-1&&left>=segments[index].beats){left-=segments[index].beats;startedAt+=segments[index].beats;index++}
  const segment=segments[index],progress=segment.beats>0?Math.min(1,left/segment.beats):1;
  const fullness=segment.from+(segment.to-segment.from)*moved(segment.piece,progress);
  const phase=phaseOf(segment.piece);
  // The count runs through the whole phase (three sips count 1 2 3 together), like a teacher counting aloud.
  let phaseStart=index;while(phaseStart>0&&phaseOf(segments[phaseStart-1].piece)===phase)phaseStart--;
  let phaseEnd=index;while(phaseEnd<segments.length-1&&phaseOf(segments[phaseEnd+1].piece)===phase)phaseEnd++;
  const phaseBeats=segments.slice(phaseStart,phaseEnd+1).reduce((a,b)=>a+b.beats,0);
  const intoPhase=segments.slice(phaseStart,index).reduce((a,b)=>a+b.beats,0)+left;
  const many=segments.filter(x=>x.piece===segment.piece).length>1&&(segment.piece==='sip'||segment.piece==='puff');
  return {round,index,segment,segments,progress,fullness,phase,beat:Math.min(Math.max(1,Math.ceil(phaseBeats)),Math.floor(intoPhase)+1),phaseBeats,
    part:many?segments.slice(0,index+1).filter(x=>x.piece===segment.piece).length:0,parts:many?segments.filter(x=>x.piece===segment.piece).length:0,startedAt};
}

/** Lung fullness at any beat (for drawing the line ahead and behind). */
export const fullnessAt=(beats:number,s:ShapeSettings)=>beats<0?0:shapeAt(beats,s).fullness;

/** Segment starts between two beats, for labels on the line and sound cues. */
export function segmentStarts(from:number,to:number,s:ShapeSettings){
  const out:{at:number;segment:Segment;round:number;index:number}[]=[];
  let at=Math.max(0,from),guard=0;
  const first=shapeAt(at,s);
  let round=first.round,index=first.index;at=first.startedAt;
  while(at<to&&guard++<400){
    const segments=roundSegments(s,round);
    if(at>=from)out.push({at,segment:segments[index],round,index});
    at+=segments[index].beats;index++;
    if(index>=segments.length){index=0;round++}
  }
  return out;
}

/** The fullness levels a round passes through between empty and full (the dashed lines in the lungs). */
export function levels(s:ShapeSettings):number[]{
  const seen=new Set<number>();
  for(const seg of roundSegments(s,0))for(const v of [seg.from,seg.to])if(v>0.001&&v<.999)seen.add(Math.round(v*1000)/1000);
  return [...seen].sort((a,b)=>a-b);
}

/** What the stage says for each piece. */
export const pieceWord=(piece:Piece,zh:boolean)=>zh?{in:'吸气',sip:'小口吸',hold:'停留',out:'呼气',puff:'推气'}[piece]:{in:'Breathe in',sip:'Sip',hold:'Hold',out:'Breathe out',puff:'Push'}[piece];
