'use client';
import {useEffect,useState} from 'react';
export const COURSE_PROGRESS_KEY='cookie-theory-completed-v1';
type Completion={staff:boolean;rhythm:boolean;measures:boolean;accidentals:boolean;keys:boolean;rests:boolean;dots:boolean;tuplets:boolean;articulation:boolean};
const LESSONS:(keyof Completion)[]=["staff","rhythm","measures","accidentals","keys","rests","dots","tuplets","articulation"];
/** Each lesson is done only when saved as true; anything else in the stored value is ignored. */
export function parseCompletion(text:string|null):Completion{
  let saved:unknown;
  try{saved=JSON.parse(text||"{}")}catch{saved=null}
  const value=saved&&typeof saved==="object"&&!Array.isArray(saved)?saved as Record<string,unknown>:{};
  return Object.fromEntries(LESSONS.map(lesson=>[lesson,value[lesson]===true])) as Completion;
}
const read=()=>{try{return parseCompletion(localStorage.getItem(COURSE_PROGRESS_KEY))}catch{return parseCompletion(null)}};
export function useCourseProgress(){
  const [completed,setCompleted]=useState<Completion>(()=>parseCompletion(null));
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(()=>{setCompleted(read())},[]);
  /** Done in this tab or saved by another one counts; a lesson is never un-finished here. */
  function finish(lesson:keyof Completion){
    const saved=read(),next=Object.fromEntries(LESSONS.map(name=>[name,completed[name]||saved[name]||name===lesson])) as Completion;
    setCompleted(next);
    try{localStorage.setItem(COURSE_PROGRESS_KEY,JSON.stringify(next))}catch{/* The current visit still shows completion. */}
  }
  return {completed,finish};
}
