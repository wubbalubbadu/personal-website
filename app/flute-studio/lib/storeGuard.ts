/**
 * Whether a saved store can safely be written (Nov 26). Each store saves by reading everything, changing one entry
 * and writing everything back; when the saved text cannot be read it reads as empty, so that one save would wipe
 * every other entry. True when nothing is saved yet or the text is JSON of the expected shape; when false the
 * caller writes nothing, and the text waits for a fix or a Device transfer import (which replaces unreadable text).
 */
export function storedReadable(key:string,shape:"list"|"map"):boolean{
  try{
    const raw=localStorage.getItem(key);
    if(raw===null)return true;
    const value:unknown=JSON.parse(raw);
    return shape==="list"?Array.isArray(value):!!value&&typeof value==="object"&&!Array.isArray(value);
  }catch{return false}
}
