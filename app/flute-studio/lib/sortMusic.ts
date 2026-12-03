"use client";
import {useEffect,useState} from "react";

/**
 * How a list of music is ordered (Dec 3): by title, by the composer's surname, or by the year it was written. Shared
 * by the Library and Daily exercises so both sort the same way. Ties fall back to the title; undated pieces go last.
 */
export type SortBy="title"|"composer"|"year";
export const SORTS:SortBy[]=["title","composer","year"];
export const SORT_LABELS:Record<SortBy,{en:string;zh:string}>={
  title:{en:"Title",zh:"曲名"},
  composer:{en:"Composer",zh:"作曲家"},
  year:{en:"Year",zh:"年份"},
};

type Sortable={title:string;composer?:string;year?:number|null};
const byTitle=(a:Sortable,b:Sortable)=>a.title.localeCompare(b.title,undefined,{numeric:true,sensitivity:"base"});
/** The name a composer is filed under: the last word ("Saint-Saëns", "Beethoven" from "Ludwig van Beethoven"). */
export const surname=(name="")=>name.trim().split(/\s+/).at(-1)??"";

export function sortMusic<T extends Sortable>(items:readonly T[],by:SortBy):T[]{
  const list=[...items];
  if(by==="composer")return list.sort((a,b)=>surname(a.composer).localeCompare(surname(b.composer),undefined,{sensitivity:"base"})||(a.composer??"").localeCompare(b.composer??"")||byTitle(a,b));
  if(by==="year")return list.sort((a,b)=>(a.year??Infinity)-(b.year??Infinity)||byTitle(a,b));
  return list.sort(byTitle);
}

/** The chosen order, kept in this browser under `key` (each page remembers its own). */
export function useSortBy(key:string,fallback:SortBy="title"):[SortBy,(next:SortBy)=>void]{
  const [by,setBy]=useState<SortBy>(fallback);
  useEffect(()=>{
    try{const saved=localStorage.getItem(key) as SortBy|null;if(saved&&SORTS.includes(saved))setBy(saved)}catch{/* Storage can be unavailable. */}
  },[key]);
  const choose=(next:SortBy)=>{setBy(next);try{localStorage.setItem(key,next)}catch{/* Keep it for this visit. */}};
  return [by,choose];
}
