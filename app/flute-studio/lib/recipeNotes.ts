"use client";
import {useEffect,useState} from "react";
import {storedReadable} from "./storeGuard";

/**
 * Your own notes in the Recipe book (Nov 25): one free-text note per recipe, plus "inbox" on the contents page for
 * notes not sorted yet. Kept on this device as `{id:{text,at}}`; Device transfer merges it per recipe, newest edit
 * wins (lib/transfer.ts), so the same recipe typed on iPad and laptop keeps the later one rather than both.
 */
export const RECIPE_NOTES_KEY="cookie:recipe-notes:v1";
const UPDATED="cookie:recipe-notes-updated";
export const INBOX_ID="inbox";
type Notes=Record<string,{text:string;at:number}>;

/** Stored notes, keeping only entries with text, so one damaged entry cannot break the search or the note fields. */
export function parseRecipeNotes(text:string|null):Notes{
  let value:unknown;
  try{value=JSON.parse(text||"{}")}catch{return {}}
  if(!value||typeof value!=="object"||Array.isArray(value))return {};
  const notes:Notes={};
  for(const [id,note] of Object.entries(value as Record<string,unknown>)){
    if(!note||typeof note!=="object")continue;
    const {text:body,at}=note as {text?:unknown;at?:unknown};
    if(typeof body==="string")notes[id]={text:body,at:typeof at==="number"&&Number.isFinite(at)?at:0};
  }
  return notes;
}

function read():Notes{
  try{return parseRecipeNotes(localStorage.getItem(RECIPE_NOTES_KEY))}catch{return {}}
}

/** Saves one note. An emptied note is kept as blank text with its time (Nov 26): removing it outright let Device
 *  transfer bring the old note back from another device. False when storage is blocked. */
export function saveRecipeNote(id:string,text:string):boolean{
  if(!storedReadable(RECIPE_NOTES_KEY,"map"))return false;
  try{
    const notes=read();
    notes[id]={text:text.trim()?text:"",at:Date.now()};
    localStorage.setItem(RECIPE_NOTES_KEY,JSON.stringify(notes));
    window.dispatchEvent(new Event(UPDATED));
    return true;
  }catch{return false}
}

/** Every note, kept current when one is saved here or in another tab. Null until read (first render on the server). */
export function useRecipeNotes():Notes|null{
  const [notes,setNotes]=useState<Notes|null>(null);
  useEffect(()=>{
    const load=()=>setNotes(read());
    load();
    window.addEventListener(UPDATED,load);window.addEventListener("storage",load);
    return()=>{window.removeEventListener(UPDATED,load);window.removeEventListener("storage",load)};
  },[]);
  return notes;
}

