import {storedReadable} from "./storeGuard";
/**
 * Two small things the score readers remember for Home's Today card.
 *
 * Where you left off: per score, the bar (MusicXML reader) or printed page and passage (excerpt reader) you were on
 * when you stopped scrolling or turned the page. A bar, not a scroll position or a page number, because page breaks
 * differ between a phone and a desktop; a printed page is the same everywhere. Kept as a list of {id, at, ...}
 * records, newest first, so a transfer keeps the later one per score.
 *
 * Playing: Listen and Record fire PRACTISING_EVENT, so a page holding a reader (Scale Studio) can tell it was
 * actually played, not just opened.
 */
export const LEFT_OFF_KEY="cookie:reader-left-off:v1";
export const PRACTISING_EVENT="cookie:practising";
export type LeftOff={/** The score's id (an excerpt passage's XML is "piece:passage"). */id:string;at:number;bar?:number;page?:number;passage?:string};
const LIMIT=12;

const whole=(value:unknown)=>typeof value==="number"&&Number.isInteger(value)&&value>0?value:undefined;
/** Saved spots from their text (Nov 26): bar and page must be whole numbers of 1 or more, or they are left out, so
 *  Home never offers "bar 2.5" or a resume link to a bar that is not a number. */
export function parseLeftOff(text:string|null):LeftOff[]{
  let value:unknown;
  try{value=JSON.parse(text||"[]")}catch{return []}
  if(!Array.isArray(value))return [];
  return value.flatMap((item:unknown):LeftOff[]=>{
    if(!item||typeof item!=="object")return [];
    const {id,at,bar,page,passage}=item as Record<string,unknown>;
    if(typeof id!=="string"||typeof at!=="number"||!Number.isFinite(at))return [];
    const spot:LeftOff={id,at},b=whole(bar),p=whole(page);
    if(b)spot.bar=b;if(p)spot.page=p;if(typeof passage==="string")spot.passage=passage;
    return [spot];
  });
}
export function readLeftOff():LeftOff[]{
  try{return parseLeftOff(localStorage.getItem(LEFT_OFF_KEY))}catch{return []}
}
export function rememberLeftOff(spot:Omit<LeftOff,"at">){
  const all=readLeftOff(),before=all.find(item=>item.id===spot.id);
  if(before&&before.bar===spot.bar&&before.page===spot.page&&before.passage===spot.passage&&Date.now()-before.at<60000)return;
  const next=[{...spot,at:Date.now()},...all.filter(item=>item.id!==spot.id)].slice(0,LIMIT);
  if(!storedReadable(LEFT_OFF_KEY,"list"))return;
  try{localStorage.setItem(LEFT_OFF_KEY,JSON.stringify(next))}catch{/* storage may be disabled */}
}
export function announcePractising(){window.dispatchEvent(new Event(PRACTISING_EVENT))}
