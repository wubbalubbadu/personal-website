"use client";

import {useEffect,useSyncExternalStore} from "react";
import {bumpTally} from "./tallyLog";
import {storedReadable} from "./storeGuard";

/**
 * Tricky bits: short passages you saved from a piece to drill. Each is a
 * range of bars (stored as measure POSITIONS, which is how the reader counts,
 * and a label with the PRINTED numbers, which is what you read), the tempos
 * you have practised it at, an optional goal tempo, and how big a step the
 * "+" chip adds. Repetition tallies live under their own key so counting a
 * rep never rewrites the bits.
 */
export type TrickyBit={
  id:string;pieceId:string;from:number;to:number;
  /** Printed bar numbers, e.g. "40–46". */
  label:string;addedAt:number;
  /** Tempos you have worked at, in the order added (no duplicates). */
  tempos:number[];goal?:number;step?:number;
  /** When you marked it done. A done bit leaves your active list for the folded Done group; it is kept, not deleted. */
  done?:number;
  /** When anything on it last changed (Nov 26). Device transfer takes the done mark, goal, step and label from the
   *  copy changed last, so "not done any more" or a cleared goal is not undone by the other device. */
  editedAt?:number;
};

export const BITS_KEY="cookie:tricky-bits:v1",TALLIES_KEY="cookie:tricky-bits:tallies:v1",CHANGED="cookie:tricky-bits";
/** Reps per tempo: {bitId: {"69": 5, "75": 3}}. You practise "five at 69, then up", so a rep belongs to a tempo.
 *  The old one-number tallies (TALLIES_KEY) move onto the bit's fastest tempo once and are then left alone. */
export const REPS_KEY="cookie:tricky-bits:reps:v1";
export type BitReps=Record<string,number>;

const readText=(key:string)=>{try{return localStorage.getItem(key)}catch{return null}};
const parseJson=(text:string|null|undefined):unknown=>{try{return text?JSON.parse(text):null}catch{return null}};
const asMap=(value:unknown)=>value&&typeof value==="object"&&!Array.isArray(value)?value as Record<string,unknown>:{};
/** Saved bits from their text: a bit needs its id and piece. One reader for both the one-off read and the live hook. */
export const parseBits=(text:string|null|undefined):TrickyBit[]=>{const list=parseJson(text);return Array.isArray(list)?(list as TrickyBit[]).filter(bit=>bit&&typeof bit.id==="string"&&typeof bit.pieceId==="string"&&!(bit as {deleted?:unknown}).deleted):[]};
/**
 * Removing a bit, or moving it to other bars, leaves a marker `{id,deleted:true,removedAt}` under its old id (Nov 26),
 * so a Device transfer from a device that still has it cannot bring it back (lib/transfer.ts). Saving that range
 * again replaces the marker. Markers ride along on every write of the list.
 */
export type RemovedBit={id:string;deleted:true;removedAt:number};
const isRemoved=(item:unknown):item is RemovedBit=>!!item&&typeof item==="object"&&(item as RemovedBit).deleted===true&&typeof (item as RemovedBit).id==="string"&&typeof (item as RemovedBit).removedAt==="number";
const removedIn=(text:string|null)=>{const list=parseJson(text);return Array.isArray(list)?list.filter(isRemoved):[]};
const writeBits=(bits:TrickyBit[],removed:string[]=[])=>{
  const kept=new Set(bits.map(bit=>bit.id)),marks=new Map<string,RemovedBit>();
  const now=Date.now();
  for(const mark of [...removedIn(readText(BITS_KEY)),...removed.map(id=>({id,deleted:true as const,removedAt:now}))])
    if(!kept.has(mark.id)&&mark.removedAt>=(marks.get(mark.id)?.removedAt??-Infinity))marks.set(mark.id,mark);
  write(BITS_KEY,[...bits,...marks.values()]);
};
const parseTallies=(text:string|null|undefined)=>asMap(parseJson(text)) as Record<string,number>;
const parseReps=(text:string|null|undefined)=>asMap(parseJson(text)) as Record<string,BitReps>;
const write=(key:string,value:unknown)=>{if(!storedReadable(key,key===BITS_KEY?"list":"map"))return;try{localStorage.setItem(key,JSON.stringify(value))}catch{/* storage may be disabled */}window.dispatchEvent(new Event(CHANGED))};

export const readBits=():TrickyBit[]=>parseBits(readText(BITS_KEY));
export const readTallies=():Record<string,number>=>parseTallies(readText(TALLIES_KEY));

export const readReps=():Record<string,BitReps>=>parseReps(readText(REPS_KEY));
/** A bit's reps across all tempos. */
export const totalReps=(reps:BitReps|undefined)=>Object.values(reps??{}).reduce((sum,count)=>sum+(Number(count)||0),0);
/** Old single tallies become reps at the bit's fastest tempo (or its only one), once per bit. */
export function migrateTallies(){
  const tallies=readTallies(),reps=readReps(),bits=readBits();let changed=false;
  for(const bit of bits){
    const old=tallies[bit.id]??0;if(!old||reps[bit.id])continue;
    const tempo=bit.tempos.length?Math.max(...bit.tempos):0;
    reps[bit.id]={[String(tempo)]:old};changed=true;
  }
  if(changed)write(REPS_KEY,reps);
}
export function bumpRep(id:string,tempo:number,delta:number){
  const reps=readReps(),bit={...(reps[id]??{})},key=String(Math.round(tempo));
  bit[key]=bumpTally(bit[key]??0,delta);reps[id]=bit;write(REPS_KEY,reps);
}

export const bitId=(pieceId:string,from:number,to:number)=>`${pieceId}:${from}-${to}`;
export const findBit=(pieceId:string,from:number,to:number)=>readBits().find(bit=>bit.id===bitId(pieceId,from,to));

/** Saves a range; saving the same range again keeps the original (and its history). The first tempo is the one on the metronome now. */
/** A saved label ("12–15", printed bar numbers) as words for the screen: "12 to 15", or "12 至 15" in Chinese. The
 *  label keeps its dash in storage (it syncs between devices); only what you read follows the no-dash copy rule. */
export const barSpan=(label:string,zh:boolean)=>label.replace("–",zh?" 至 ":" to ");

export function addBit(input:{pieceId:string;from:number;to:number;label:string;tempo?:number}){
  const id=bitId(input.pieceId,input.from,input.to),all=readBits();
  if(all.some(bit=>bit.id===id))return all.find(bit=>bit.id===id)!;
  const bit:TrickyBit={id,pieceId:input.pieceId,from:input.from,to:input.to,label:input.label,addedAt:Date.now(),tempos:input.tempo&&input.tempo>0?[Math.round(input.tempo)]:[]};
  writeBits([...all,bit]);return bit;
}
export function updateBit(id:string,change:(bit:TrickyBit)=>TrickyBit){
  writeBits(readBits().map(bit=>bit.id===id?{...change(bit),editedAt:Date.now()}:bit));
}
export function removeBit(id:string){
  writeBits(readBits().filter(bit=>bit.id!==id),[id]);
  const tallies=readTallies();if(id in tallies){delete tallies[id];write(TALLIES_KEY,tallies)}
  const reps=readReps();if(id in reps){delete reps[id];write(REPS_KEY,reps)}
}
/** Moves a bit to new bars: it keeps its tempos, goal and tally under the new id. If that range is already saved, the two merge into it. */
export function moveBit(id:string,range:{from:number;to:number;label:string}){
  const all=readBits(),bit=all.find(entry=>entry.id===id);if(!bit)return;
  const nextId=bitId(bit.pieceId,range.from,range.to);if(nextId===id){updateBit(id,entry=>({...entry,label:range.label}));return}
  const moved:TrickyBit={...bit,id:nextId,from:range.from,to:range.to,label:range.label};
  const target=all.find(entry=>entry.id===nextId);
  const merged={...(target?{...target,tempos:[...new Set([...target.tempos,...moved.tempos])].sort((a,b)=>a-b),goal:target.goal??moved.goal}:moved),editedAt:Date.now()};
  writeBits([...all.filter(entry=>entry.id!==id&&entry.id!==nextId),merged],[id]);
  const tallies=readTallies();tallies[nextId]=(tallies[nextId]??0)+(tallies[id]??0);delete tallies[id];write(TALLIES_KEY,tallies);
  const reps=readReps(),from=reps[id]??{},into={...(reps[nextId]??{})};
  for(const [tempo,count] of Object.entries(from))into[tempo]=(into[tempo]??0)+count;
  if(reps[id]){delete reps[id];reps[nextId]=into;write(REPS_KEY,reps)}
}

/** Marks a bit done (it moves to Done) or puts it back on your active list. */
export const setBitDone=(id:string,done:boolean)=>updateBit(id,bit=>{const next={...bit};if(done)next.done=Date.now();else delete next.done;return next});
/** The bits you are still working on (not marked done). */
export const activeBits=(bits:TrickyBit[])=>bits.filter(bit=>!bit.done);
/** The tempo-history and rep key for a bit (lib/tempoHistory.ts, lib/repLog.ts). */
export const bitHistoryKey=(bit:Pick<TrickyBit,"id">)=>`tricky:${bit.id}`;
/**
 * Opens the piece at the bit's bars, selected, with the close-up open. `back` is where the reader's back arrow goes:
 * the Tricky bits page (the default) or My Studio.
 */
export const bitHref=(bit:TrickyBit,{back="tricky-bits",change=false,closeup=true}:{back?:"tricky-bits"|"studio";change?:boolean;closeup?:boolean}={})=>
  `/flute-studio/music/${bit.pieceId}?bars=${bit.from}-${bit.to}&from=${back}&open=${encodeURIComponent(bit.id)}${closeup&&!change?"&closeup=1":""}${change?`&change=${encodeURIComponent(bit.id)}`:""}`;

export const addTempo=(id:string,tempo:number)=>updateBit(id,bit=>bit.tempos.includes(tempo)||tempo<20||tempo>300?bit:{...bit,tempos:[...bit.tempos,tempo]});
export const removeTempo=(id:string,tempo:number)=>updateBit(id,bit=>({...bit,tempos:bit.tempos.filter(value=>value!==tempo)}));
export const setGoal=(id:string,goal:number|undefined)=>updateBit(id,bit=>({...bit,goal:goal&&goal>0?Math.round(goal):undefined}));
export const setStep=(id:string,step:number)=>updateBit(id,bit=>({...bit,step:Math.max(1,Math.round(step))}));
export function bumpBitTally(id:string,delta:number){
  const tallies=readTallies();tallies[id]=bumpTally(tallies[id]??0,delta);write(TALLIES_KEY,tallies);
}

const subscribe=(onChange:()=>void)=>{
  window.addEventListener(CHANGED,onChange);window.addEventListener("storage",onChange);
  return()=>{window.removeEventListener(CHANGED,onChange);window.removeEventListener("storage",onChange)};
};
/** The three saved texts in one string, so one change re-renders once. Joined with NUL, which JSON always escapes, so
 *  no saved text can contain the separator (Nov 26: it was "|", which a saved text could hold). */
const SEPARATOR="\u0000";
const snapshot=()=>[BITS_KEY,TALLIES_KEY,REPS_KEY].map(key=>readText(key)??"").join(SEPARATOR);

/** The saved bits and tallies, live. Empty on the server and the first paint. */
export function useTrickyBits(){
  const raw=useSyncExternalStore(subscribe,snapshot,()=>"");
  useEffect(migrateTallies,[]);
  const [bitsRaw,talliesRaw,repsRaw]=raw.split(SEPARATOR);
  return {bits:parseBits(bitsRaw),tallies:parseTallies(talliesRaw),reps:parseReps(repsRaw)};
}
