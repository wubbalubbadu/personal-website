import {majorKeys,scaleTypes,scaleMusicXML,keyForType,type ScaleTypeId} from '../exercises/scales/scale-score';
import {pitchClass,type PassageEvent} from './passageAnalysis';

const serialize=(doc:Document)=>new XMLSerializer().serializeToString(doc);

/** Keep the source notation, carrying the active clef, key, meter and divisions into the selection. */
export function extractMeasures(xml:string,from:number,to:number){
  const doc=new DOMParser().parseFromString(xml,'application/xml');
  if(doc.querySelector('parsererror'))throw new Error('This score could not be opened.');
  const part=doc.querySelector('part');if(!part)throw new Error('No music was found.');
  doc.querySelectorAll('part').forEach(p=>{if(p!==part)p.remove()});
  doc.querySelectorAll('score-part').forEach(p=>{if(p.id!==part.id)p.remove()});
  const bars=Array.from(part.children).filter(n=>n.tagName==='measure');
  const low=Math.max(1,Math.min(from,to)),high=Math.min(bars.length,Math.max(from,to));
  const attributes=new Map<string,Element>(),activeSlurs=new Map<string,Element>();
  bars.slice(0,low-1).forEach(bar=>{
    bar.querySelectorAll('attributes > *').forEach(a=>attributes.set(a.tagName+':'+(a.getAttribute('number')??''),a));
    bar.querySelectorAll('slur').forEach(s=>{const id=s.getAttribute('number')??'1';if(s.getAttribute('type')==='start')activeSlurs.set(id,s);if(s.getAttribute('type')==='stop')activeSlurs.delete(id)});
  });
  bars.forEach((bar,i)=>{if(i<low-1||i>=high)bar.remove()});
  const first=part.querySelector('measure');if(!first)throw new Error('Select at least one measure.');
  let attrs=first.querySelector('attributes');if(!attrs){attrs=doc.createElement('attributes');first.prepend(attrs)}
  attributes.forEach((a,key)=>{if(!Array.from(attrs!.children).some(c=>c.tagName+':'+(c.getAttribute('number')??'')===key))attrs!.append(a.cloneNode(true))});
  const lastDynamic=bars.slice(0,low-1).flatMap(bar=>Array.from(bar.querySelectorAll('direction')).filter(d=>d.querySelector('dynamics'))).at(-1);
  if(lastDynamic){const carried=lastDynamic.cloneNode(true) as Element;carried.querySelectorAll('offset').forEach(n=>n.remove());attrs.after(carried)}
  const notes=Array.from(part.querySelectorAll('note')).filter(n=>n.querySelector('pitch')&&!n.querySelector('grace'));
  const notations=(note:Element)=>{let n=note.querySelector('notations');if(!n){n=doc.createElement('notations');note.append(n)}return n};
  if(notes.length){
    activeSlurs.forEach((s,id)=>{const start=s.cloneNode(true) as Element;start.setAttribute('type','start');start.setAttribute('number',id);notations(notes[0]).prepend(start)});
    const open=new Map<string,Element>();
    part.querySelectorAll('slur').forEach(s=>{const id=s.getAttribute('number')??'1';if(s.getAttribute('type')==='start')open.set(id,s);else if(s.getAttribute('type')==='stop'){if(open.has(id))open.delete(id);else s.remove()}});
    open.forEach((s,id)=>{const stop=doc.createElement('slur');stop.setAttribute('type','stop');stop.setAttribute('number',id);notations(notes.at(-1)!).append(stop)});
    notes[0].querySelectorAll('tie[type="stop"],tied[type="stop"]').forEach(n=>n.remove());
    notes.at(-1)!.querySelectorAll('tie[type="start"],tied[type="start"]').forEach(n=>n.remove());
  }
  doc.querySelectorAll('print,credit,work,movement-title,identification,part-name,part-abbreviation,measure-style').forEach(n=>n.remove());
  doc.querySelectorAll('[default-x],[default-y],[relative-x],[relative-y]').forEach(n=>['default-x','default-y','relative-x','relative-y'].forEach(a=>n.removeAttribute(a)));
  return serialize(doc);
}


/** A preparation exercise, ranked by shared pitches and stepwise motion, not a claim about the passage's key. */
export function relatedScale(events:PassageEvent[],sourceXml?:string){
  const pitches=events.flatMap(e=>e.p&&!e.tied?[e.p]:[]),pcs=pitches.map(pitchClass).filter((x):x is number=>x!==null),distinct=[...new Set(pcs)];
  const arpeggio=relatedArpeggio(pitches,pcs);if(arpeggio)return arpeggio;
  if(distinct.length<4)return null;
  // One scale form first. Only when none fits, a minor passage that mixes the raised and natural 6th and 7th is judged against all three forms together.
  const rank=(union:boolean)=>majorKeys.flatMap(key=>scaleTypes.filter(t=>['major','natural','harmonic','melodic'].includes(t.id)).map(type=>{
    const own=new Set(type.intervals.map(i=>(key.pc+i)%12));
    const tones=type.id==='major'||!union?own:new Set(scaleTypes.filter(t=>['natural','harmonic','melodic'].includes(t.id)).flatMap(t=>t.intervals.map(i=>(key.pc+i)%12)));
    const matched=distinct.filter(p=>tones.has(p)),ownMatched=distinct.filter(p=>own.has(p)).length;
    const steps=pcs.slice(1).filter((p,i)=>tones.has(p)&&tones.has(pcs[i])&&[1,2,10,11].includes((p-pcs[i]+12)%12)).length;
    return {key,type,matched,steps,// Ties: major first (the plain reading of a signature), the final note above the first (a pickup on the
      // dominant is common, an ending off the tonic rare), and the tonic's share of the notes.
      score:matched.length*3+ownMatched*.1+(type.id==='melodic'?.05:0)+(type.id==='major'?.1:0)+steps+(pcs[0]===key.pc?1:0)+(pcs.at(-1)===key.pc?1.5:0)+pcs.filter(p=>p===key.pc).length/Math.max(1,pcs.length)};
  })).filter(c=>c.matched.length/distinct.length>=.8&&c.steps>=3).sort((a,b)=>b.score-a.score);
  const ranked=rank(false),best=ranked[0]??rank(true)[0];if(!best)return null;
  // Same notes, nothing to tell them apart (no tonic at either end): a major key and its relative natural minor tie.
  // Major is shown (it is the usual reading of a key signature), with the minor named beside it.
  const relative=best.type.id==='major'?ranked.find(c=>c.type.id==='natural'&&c.key.pc===(best.key.pc+9)%12&&Math.abs(c.score-best.score)<.05):undefined;
  const written=sourceXml?Array.from(new DOMParser().parseFromString(sourceXml,'application/xml').querySelectorAll('pitch')).map(p=>{const alter=Number(p.querySelector('alter')?.textContent??0);return `${p.querySelector('step')?.textContent}${alter===1?'♯':alter===-1?'♭':''}${p.querySelector('octave')?.textContent}`}):pitches;
  const evidence=[...new Set(written.filter(p=>best.matched.includes(pitchClass(p)!)).map(p=>p.replace(/\d+$/,'')))];
  const midi=pitches.map(p=>{const m=p.match(/(\d+)$/)!;return (Number(m[1])+1)*12+pitchClass(p)!});
  const span={low:Math.max(59,Math.min(...midi)),high:Math.min(98,Math.max(...midi))};
  const spelling=keyForType(best.key,best.type).label;
  const also=relative?` (or ${keyForType(relative.key,relative.type).label.replace(/^./,c=>c.toUpperCase())} minor)`:'';
  return {label:`${spelling[0].toUpperCase()+spelling.slice(1)} ${best.type.label.toLowerCase()}${also}`,key:best.key.id,type:best.type.id as ScaleTypeId,evidence,xml:scaleMusicXML(best.key,'custom',{kind:'whole',mode:'tongue'},'even',best.type.id,'scale','none','lowest',span)};
}

/**
 * A passage built on one triad (a broken chord: Badinerie's opening is B minor) is practised as that key's
 * arpeggio, not its scale. It counts when nearly every note (85%) is a tone of one major or minor triad,
 * all three tones are there, and the line mostly leaps (a run of steps through chord tones is a scale).
 */
function relatedArpeggio(pitches:string[],pcs:number[]){
  if(pcs.length<4)return null;
  const leaps=pcs.slice(1).filter((p,i)=>{const d=(p-pcs[i]+12)%12;return d>=3&&d<=9}).length/Math.max(1,pcs.length-1);
  if(leaps<.4)return null;
  const best=majorKeys.flatMap(key=>(['major','natural'] as const).map(typeId=>{
    const triad=[0,typeId==='major'?4:3,7].map(i=>(key.pc+i)%12);
    const share=pcs.filter(p=>triad.includes(p)).length/pcs.length;
    return {key,typeId,share,complete:triad.every(t=>pcs.includes(t)),score:share+(pcs[0]===key.pc?.05:0)+(pcs.at(-1)===key.pc?.05:0)};
  })).filter(c=>c.complete&&c.share>=.85).sort((a,b)=>b.score-a.score)[0];
  if(!best)return null;
  const type=scaleTypes.find(t=>t.id===best.typeId)!;
  const midi=pitches.map(p=>{const m=p.match(/(\d+)$/)!;return (Number(m[1])+1)*12+pitchClass(p)!});
  const span={low:Math.max(59,Math.min(...midi)),high:Math.min(98,Math.max(...midi))};
  const spelling=keyForType(best.key,type).label;
  return {label:`${spelling[0].toUpperCase()+spelling.slice(1)} ${best.typeId==='major'?'major':'minor'} arpeggio`,key:best.key.id,type:best.typeId as ScaleTypeId,form:'arpeggio' as const,evidence:[] as string[],xml:scaleMusicXML(best.key,'custom',{kind:'whole',mode:'tongue'},'even',best.typeId,'arpeggio','none','lowest',span)};
}

/**
 * The scales and arpeggios a whole piece uses, in the order they first appear, for "Scales in this piece" (Scale
 * Studio opens set to exactly these). Read from its fast runs: every unbroken stretch of six or more eighths or shorter
 * (a rest or a long note ends it). A mostly stepwise run is a scale, judged on its own notes by relatedScale (so a G minor run
 * with F♯ and E♭ is harmonic, one with F♯ and E natural melodic; both are kept). A leaping run is an arpeggio: a
 * diminished seventh (every note a minor third apart) becomes the diminished arpeggio, a triad its key's arpeggio.
 * Slow music adds the keys its phrases come to rest in (see the section pass below), so a slow tune around a fast
 * middle still gets its own key.
 */
export type PieceScale={key:string;type:ScaleTypeId;form:'scale'|'arpeggio'};
export function pieceScales(events:PassageEvent[],measureStarts:number[],signatures:number[],unitsPerBeat:number){
  // Each reading is counted; a long unbroken run (the Scherzo is pages of sixteenths) is judged a bar or two at a
  // time so its key changes are not blurred together, and a scale needs two readings to count, so one ambiguous
  // fragment cannot add a stray key.
  // `first` is the event index where a reading was first made, so scales come out in the order the piece uses them.
  const counts=new Map<string,{scale:PieceScale;n:number;first:number}>();
  const add=(scale:PieceScale,at:number,weight=1)=>{const id=`${scale.key}:${scale.type}:${scale.form}`;const seen=counts.get(id);if(seen)seen.n+=weight;else counts.set(id,{scale,n:weight,first:at})};
  const judge=(run:PassageEvent[],at:number)=>{
    const pcs=run.flatMap(e=>e.p&&!e.tied?[pitchClass(e.p)]:[]).filter((x):x is number=>x!==null);
    if(pcs.length<4)return;
    const moves=pcs.slice(1).map((p,i)=>Math.min((p-pcs[i]+12)%12,(pcs[i]-p+12)%12)),steps=moves.filter(m=>m>=1&&m<=2).length/Math.max(1,moves.length);
    const distinct=[...new Set(pcs)];
    // A diminished seventh: three or four notes, all a minor third (or tritone) apart, moving by leaps.
    if(steps<.4&&distinct.length>=3&&distinct.every(p=>(p-distinct[0]+12)%3===0)){
      const root=majorKeys.find(k=>k.pc===pcs[0]);if(root)add({key:root.id,type:'diminished',form:'arpeggio'},at);return;
    }
    const scale=relatedScale(run);
    if(scale)add({key:scale.key,type:scale.type,form:'form' in scale&&scale.form==='arpeggio'?'arpeggio':'scale'},at);
  };
  let run:number[]=[];
  const fast=unitsPerBeat/2+1e-9,inRun=new Set<number>();
  const judgeRun=(indices:number[])=>{
    if(indices.length<6)return;
    indices.forEach(i=>inRun.add(i));
    const notes=indices.map(i=>events[i]);
    if(notes.length<=12){judge(notes,indices[0]);return}
    for(let i=0;i+4<=notes.length;i+=8)judge(notes.slice(i,Math.min(notes.length,i+8)),indices[i]);
  };
  events.forEach((event,i)=>{
    if(event.p&&!event.tied&&event.d<=fast){run.push(i);return}
    judgeRun(run);run=[];
  });
  judgeRun(run);
  const found=[...counts.values()].filter(entry=>entry.n>=2);
  // Then each key-signature section's slower music. Dec 4: this used to run only when a piece had no fast runs at
  // all, so Dance of the Blessed Spirits, whose fast runs are all in the D minor middle, never got the F major
  // around it. A signature stands for a major key and its relative minor, which share every note, so with runs
  // elsewhere the slow music is not ranked by its notes: each of the two is added when at least two phrases come to
  // rest on its tonic (a half note or longer, or a note before a rest), and no scale on that tonic was found already
  // (the Badinerie's slow notes must not add a second B minor beside the one its runs give).
  // A piece with no runs at all still reads each section whole (shorter windows of a slow tune picked up stray keys,
  // like E minor from a phrase that ends on E).
  const sections:{scale:PieceScale;first:number}[]=[];
  const tonicOf=(s:PieceScale)=>majorKeys.find(k=>k.id===s.key)?.pc;
  const taken=(pc:number)=>[...found.map(f=>f.scale),...sections.map(x=>x.scale)].some(s=>tonicOf(s)===pc);
  for(let start=1;start<=measureStarts.length;){
    let end=start;
    while(end<measureStarts.length&&signatures[end]===signatures[start-1])end++;
    const from=measureStarts[start-1]??0,to=measureStarts[end]??events.length;
    if(!found.length){
      const scale=relatedScale(events.slice(from,to));
      if(scale&&!taken(majorKeys.find(k=>k.id===scale.key)!.pc))sections.push({scale:{key:scale.key,type:scale.type,form:'scale'},first:from});
    }else{
      const majorPc=(((signatures[start-1]??0)*7)%12+12)%12,minorPc=(majorPc+9)%12;
      const rests=new Map<number,{n:number;at:number}>();
      for(let i=from;i<to;i++){
        const e=events[i];if(!e.p||e.tied||inRun.has(i))continue;
        const next=events[i+1];
        if(e.d<unitsPerBeat*2-1e-9&&next&&next.p)continue;
        const pc=pitchClass(e.p);if(pc===null)continue;
        const seen=rests.get(pc);if(seen)seen.n++;else rests.set(pc,{n:1,at:i});
      }
      for(const [pc,type] of [[majorPc,'major'],[minorPc,'harmonic']] as const){
        const r=rests.get(pc),key=majorKeys.find(k=>k.pc===pc);
        if(r&&r.n>=2&&key&&!taken(pc))sections.push({scale:{key:key.id,type,form:'scale'},first:r.at});
      }
    }
    start=end+1;
  }
  return [...found,...sections].sort((a,b)=>a.first-b.first).map(entry=>entry.scale);
}
