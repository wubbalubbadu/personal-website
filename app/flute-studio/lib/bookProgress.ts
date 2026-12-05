"use client";

import {useSyncExternalStore} from "react";

/**
 * Where you are in each book: the numbers you have opened, the ones you
 * marked done, and the last one you opened (what "Continue" goes back to).
 *
 * Kept per book rather than in the shared recents list, which holds only a
 * handful of ids across the whole studio and would forget a 15-etude book
 * long before you finished it. Opening a piece is recorded by the reader;
 * "done" is only ever set by you, on the book page.
 */
export type BookProgress={last?:number;opened:number[];done:number[]};

const KEY="cookie:book-progress:v1";
const EVENT="cookie:book-progress";

const isNumber=(value:unknown):value is number=>Number.isInteger(value)&&(value as number)>0;
const numbers=(value:unknown)=>Array.isArray(value)?[...new Set(value.filter(isNumber))]:[];
/** One book's entry with only whole piece numbers kept, so a damaged entry cannot crash the reader or the book page. */
export function cleanBookEntry(entry:unknown):BookProgress{
  if(!entry||typeof entry!=="object"||Array.isArray(entry))return {opened:[],done:[]};
  const {last,opened,done}=entry as Record<string,unknown>;
  return {...(isNumber(last)?{last}:{}),opened:numbers(opened),done:numbers(done)};
}
/** Every book. Unreadable text starts over (decided earlier: progress is easy to rebuild, a crash is not). */
export function parseBookProgress(text:string|null):Record<string,BookProgress>{
  let value:unknown;
  try{value=JSON.parse(text||"{}")}catch{return {}}
  if(!value||typeof value!=="object"||Array.isArray(value))return {};
  return Object.fromEntries(Object.entries(value).map(([id,entry])=>[id,cleanBookEntry(entry)]));
}
function readAll():Record<string,BookProgress>{
  try{return parseBookProgress(localStorage.getItem(KEY))}catch{return {}}
}
function writeAll(value:Record<string,BookProgress>){
  try{localStorage.setItem(KEY,JSON.stringify(value))}catch{/* storage may be disabled */}
  window.dispatchEvent(new Event(EVENT));
}
function update(bookId:string,change:(current:BookProgress)=>BookProgress){
  const all=readAll();
  all[bookId]=change(all[bookId]??{opened:[],done:[]});
  writeAll(all);
}

export function recordOpened(bookId:string,number:number){
  update(bookId,current=>({...current,last:number,opened:current.opened.includes(number)?current.opened:[...current.opened,number]}));
}
/** Forget one book's ticks and last opened (a freshly made warm-up starts clean). */
export function resetBook(bookId:string){const all=readAll();if(!(bookId in all))return;delete all[bookId];writeAll(all)}
export function toggleDone(bookId:string,number:number){
  update(bookId,current=>({...current,done:current.done.includes(number)?current.done.filter(n=>n!==number):[...current.done,number]}));
}

const subscribe=(onChange:()=>void)=>{
  window.addEventListener(EVENT,onChange);window.addEventListener("storage",onChange);
  return()=>{window.removeEventListener(EVENT,onChange);window.removeEventListener("storage",onChange)};
};
const EMPTY:BookProgress={opened:[],done:[]};

/** One book's progress. Read as the raw stored string so the snapshot is stable between renders. */
export function useBookProgress(bookId:string):BookProgress{
  const raw=useSyncExternalStore(subscribe,()=>{try{return localStorage.getItem(KEY)}catch{return null}},()=>null);
  if(!raw)return EMPTY;
  return parseBookProgress(raw)[bookId]??EMPTY;
}
