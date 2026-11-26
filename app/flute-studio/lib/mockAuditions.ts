"use client";

import {useSyncExternalStore} from "react";
import type {MusicItem} from "../../../content/music-library";
import {storedReadable} from "./storeGuard";

/**
 * Mock auditions: the studio picks a few excerpts from a deadline at random and you play them back to back, the way
 * a panel would ask for them. A run keeps only what happened: which excerpts, in what order, how long each took,
 * and a line you may write to yourself afterwards. No scores or ratings.
 *
 * Stored as a list of records so the transfer merge (lib/transfer.ts) matches them by id and keeps the newer copy.
 * `at` is the last edit and stays the first time field (transfer reads `at` before `startedAt`). A deleted run stays
 * as a tombstone so an older transfer code cannot bring it back.
 */
export type MockExcerpt={/** Library id. */piece:string;/** Excerpt passage id, when the piece has several. */passage?:string;
  /** Seconds it was on the stand, once you moved on. */seconds?:number;/** One line to yourself, written at the end. */note?:string};
export type MockRun={id:string;at:number;deadlineId:string;deadlineName:string;startedAt:number;endedAt?:number;
  /** Seconds of breathing room between excerpts (0: straight on). */pause:number;items:MockExcerpt[];deleted?:boolean};

export const MOCK_RUNS_KEY="cookie:practice-mock-runs:v1";
const CHANGED="cookie:practice-mock-runs";

const isObject=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value);
const time=(value:unknown)=>typeof value==="number"&&Number.isFinite(value)&&value>=0?value:undefined;
/**
 * Saved runs from their text, each one checked (Nov 26): a run needs a real start time (the list sorts and dates by
 * it), and each excerpt a piece id, or the page would throw reading it. A deleted run is kept with its id and time so
 * an older transfer cannot bring it back.
 */
export function parseMockRuns(text:string|null):MockRun[]{
  let value:unknown;
  try{value=JSON.parse(text||"[]")}catch{return []}
  if(!Array.isArray(value))return [];
  return value.flatMap((run:unknown):MockRun[]=>{
    if(!isObject(run)||typeof run.id!=="string")return [];
    const base={id:run.id,at:time(run.at)??0,deadlineId:typeof run.deadlineId==="string"?run.deadlineId:"",
      deadlineName:typeof run.deadlineName==="string"?run.deadlineName:"",pause:time(run.pause)??0};
    if(run.deleted===true)return [{...base,startedAt:time(run.startedAt)??0,items:[],deleted:true}];
    const startedAt=time(run.startedAt),endedAt=time(run.endedAt);
    if(startedAt===undefined||!Array.isArray(run.items))return [];
    const items=run.items.flatMap((item:unknown):MockExcerpt[]=>{
      if(!isObject(item)||typeof item.piece!=="string")return [];
      const seconds=time(item.seconds);
      return [{piece:item.piece,...(typeof item.passage==="string"?{passage:item.passage}:{}),
        ...(seconds!==undefined?{seconds}:{}),...(typeof item.note==="string"?{note:item.note}:{})}];
    });
    // A run whose excerpts were all damaged has nothing to show (one saved with none is left as it was).
    return items.length||!run.items.length?[{...base,startedAt,...(endedAt!==undefined?{endedAt}:{}),items}]:[];
  });
}
function read():MockRun[]{
  try{return parseMockRuns(localStorage.getItem(MOCK_RUNS_KEY))}catch{return []}
}
function write(all:MockRun[]){
  if(!storedReadable(MOCK_RUNS_KEY,"list"))return;
  try{localStorage.setItem(MOCK_RUNS_KEY,JSON.stringify(all))}catch{/* storage may be disabled */}
  window.dispatchEvent(new Event(CHANGED));
}

/** Create or replace a run. Always strictly newer than the copy it replaces, so the transfer merge keeps it. */
export function saveMockRun(next:Omit<MockRun,"at">){
  const all=read(),before=all.find(item=>item.id===next.id);
  const record:MockRun={...next,at:Math.max(Date.now(),(before?.at??0)+1)};
  write(before?all.map(item=>item.id===next.id?record:item):[...all,record]);
  return record;
}
export function deleteMockRun(id:string){
  write(read().map(item=>item.id===id?{...item,at:Math.max(Date.now(),item.at+1),items:[],deleted:true}:item));
}

const subscribe=(onChange:()=>void)=>{
  window.addEventListener(CHANGED,onChange);window.addEventListener("storage",onChange);
  return()=>{window.removeEventListener(CHANGED,onChange);window.removeEventListener("storage",onChange)};
};
const snapshot=()=>{try{return localStorage.getItem(MOCK_RUNS_KEY)??""}catch{return ""}};

/** Live runs, newest first. Empty on the server and the first render. */
export function useMockRuns():MockRun[]{
  const raw=useSyncExternalStore(subscribe,snapshot,()=>"");
  if(!raw)return [];
  return read().filter(item=>!item.deleted).sort((a,b)=>b.startedAt-a.startedAt);
}

/**
 * What a deadline can ask for: each passage of an excerpt counts on its own (a panel asks for "Daphnis, Daybreak",
 * not "Daphnis"); any other piece with a score counts once. Pieces with nothing to read are left out.
 */
export function mockPool(pieces:string[],library:MusicItem[]):MockExcerpt[]{
  return pieces.flatMap(id=>{
    const item=library.find(entry=>entry.id===id);
    if(!item)return [];
    if(item.excerpt)return item.excerpt.passages?.length?item.excerpt.passages.map(passage=>({piece:id,passage:passage.id})):[{piece:id}];
    return item.scorePath?[{piece:id}]:[];
  });
}

/** `count` of the pool in a fresh random order, none twice (Fisher-Yates, then the first few). */
export function drawExcerpts(pool:MockExcerpt[],count:number,random=Math.random):MockExcerpt[]{
  const order=[...pool];
  for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  return order.slice(0,Math.max(1,Math.min(count,order.length))).map(({piece,passage})=>passage?{piece,passage}:{piece});
}

/** "1:05", or "12 s" under a minute. */
export function runClock(seconds:number,zh:boolean){
  const whole=Math.max(0,Math.round(seconds));
  if(whole<60)return zh?`${whole} 秒`:`${whole} s`;
  return `${Math.floor(whole/60)}:${String(whole%60).padStart(2,"0")}`;
}
