/**
 * Moving the studio between devices without an account or a server.
 *
 * Everything the studio remembers lives in this browser's localStorage under
 * keys starting with "cookie". A transfer code is those keys as JSON, gzipped
 * and written in URL-safe base64 behind a short version tag:
 *
 *   CFS1.<base64url(gzip(JSON))>
 *
 * The same text can travel as a copied code (Notes, Messages, email, WeChat)
 * or as a small .txt file. Reading it back merges into what the receiving
 * device already has (see `merge`). Conflict rules preserve separate records,
 * and a code made without the pencil drawings never touches the
 * drawings already there.
 */

import {pruneCleared} from "./historyMonths";
import {isDeviceOnly} from "./settingsRegistry";

const TAG="CFS1.";

/** Keys that describe this screen or a running clock rather than you stay on each device (lib/settingsRegistry.ts). */
const isStudioKey=(key:string)=>key.startsWith("cookie")&&!isDeviceOnly(key);
/** Pencil ink is stored as drawn strokes and is by far the biggest thing kept. */
export const isDrawing=(key:string)=>key.endsWith(":ink")||/:annotations:v2$/.test(key);

/*
 * Backup reminder. Each device keeps its own dates (both are device-only
 * keys above): when it was first used and when a code or file was last
 * made on it. A device is "due" once it has been used for two weeks with
 * no backup, or 30 days have passed since the last one. New visitors are
 * never nagged on day one.
 */
const FIRST_USE_KEY="cookie:backup:first-use",LAST_BACKUP_KEY="cookie:backup:last";
const DAY=86_400_000;
export function markBackedUp(){try{localStorage.setItem(LAST_BACKUP_KEY,new Date().toISOString())}catch{/* Storage may be disabled. */}}
/** Days since the last backup, null if never; and whether a reminder is due. */
export function backupStatus(now=Date.now()):{days:number|null;due:boolean}{
  try{
    let first=localStorage.getItem(FIRST_USE_KEY);
    if(!first){first=new Date(now).toISOString();localStorage.setItem(FIRST_USE_KEY,first)}
    const last=localStorage.getItem(LAST_BACKUP_KEY);
    if(last){const days=Math.floor((now-Date.parse(last))/DAY);return {days,due:days>=30}}
    return {days:null,due:now-Date.parse(first)>=14*DAY};
  }catch{return {days:null,due:false}}
}
/**
 * Asks the browser not to clear this site's storage on its own. It is not
 * a permission prompt in Safari or Chrome (they decide quietly); Firefox
 * may ask. It cannot stop someone clearing their data by hand.
 */
export function requestPersistentStorage(){
  void navigator.storage?.persisted?.().then(already=>{if(!already)return navigator.storage.persist?.()}).catch(()=>{});
}

export type Snapshot={at:string;data:Record<string,string>};

export function collect(withDrawings:boolean):Snapshot{
  const data:Record<string,string>={};
  for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);
    if(!key||!isStudioKey(key)||(!withDrawings&&isDrawing(key)))continue;
    const value=localStorage.getItem(key);
    if(value!==null)data[key]=value;
  }
  return {at:new Date().toISOString(),data};
}

/** Bytes the drawings on this device take, so the page can say what leaving them out saves. */
export function drawingSize(){
  let size=0;
  // Read during render, so a browser that blocks storage gets 0 instead of a broken page.
  try{for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(key&&isDrawing(key))size+=localStorage.getItem(key)?.length??0}}catch{return 0}
  return size;
}

async function gzip(text:string,direction:"compress"|"decompress"){
  const stream=direction==="compress"?new CompressionStream("gzip"):new DecompressionStream("gzip");
  const source=direction==="compress"?new Blob([text]).stream():new Blob([fromBase64(text) as BlobPart]).stream();
  return new Response(source.pipeThrough(stream));
}
function toBase64(bytes:Uint8Array){
  let binary="";
  // In slices: spreading 100 KB into one fromCharCode call overflows the stack.
  for(let i=0;i<bytes.length;i+=0x8000)binary+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
  return btoa(binary).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
function fromBase64(text:string){
  const binary=atob(text.replace(/-/g,"+").replace(/_/g,"/"));
  return Uint8Array.from(binary,char=>char.charCodeAt(0));
}

export async function encode(snapshot:Snapshot){
  const packed=await (await gzip(JSON.stringify(snapshot),"compress")).arrayBuffer();
  return TAG+toBase64(new Uint8Array(packed));
}

/** Why a pasted code can't be read, in words for the page. */
export type DecodeError="not-a-code"|"damaged";

export async function decode(input:string):Promise<Snapshot|DecodeError>{
  // Messages and Notes like to wrap long text, so whitespace is ignored.
  const code=input.replace(/\s+/g,"");
  if(!code.startsWith(TAG))return "not-a-code";
  try{
    const parsed=JSON.parse(await (await gzip(code.slice(TAG.length),"decompress")).text());
    if(typeof parsed?.at!=="string"||typeof parsed.data!=="object"||!parsed.data)return "damaged";
    // Only studio keys, and only strings, are ever written back.
    const data:Record<string,string>={};
    for(const [key,value] of Object.entries(parsed.data))if(isStudioKey(key)&&typeof value==="string")data[key]=value;
    return {at:parsed.at,data};
  }catch{return "damaged"}
}

/**
 * All or nothing (Nov 26): every merged value is worked out first, and if the device runs out of room partway
 * through, what was already written goes back to how it was. Throws so the page can say so; before, a full
 * device stopped the import halfway with no message.
 */
export function apply(snapshot:Snapshot){
  const before=new Map<string,string|null>(),after=new Map<string,string>();
  for(const [key,value] of Object.entries(snapshot.data)){const here=localStorage.getItem(key);before.set(key,here);after.set(key,merge(here,value,key))}
  const written:string[]=[];
  try{for(const [key,value] of after){localStorage.setItem(key,value);written.push(key)}}
  catch(error){
    for(const key of written){const old=before.get(key);try{if(old===null||old===undefined)localStorage.removeItem(key);else localStorage.setItem(key,old)}catch{/* Putting back is smaller than what failed, so it fits. */}}
    throw error;
  }
  // Months cleared on either device stay cleared: combining lists would otherwise bring them back.
  pruneCleared();
}

/**
 * One stored value, from this device (`here`) and from the code (`arriving`).
 *
 * - Lists of records or ids (practice sessions, pitch history, saved music,
 *   saved exercises and older saved scale sets, deadlines, mock audition runs) are combined, so
 *   practice done on either device is kept. The same record on both sides keeps the newer copy. Legacy lists
 *   do not carry deletion history.
 * - Objects (book progress and tempos) merge field by field.
 * - Tricky-bit tempos combine; goals and steps take the code value. Tallies
 *   keep the higher count, avoiding inflation on repeated imports.
 * - Tempo history keeps, for each thing and day, the higher tempo.
 * - Pitch traces combine per note, then keep five: the steadiest and the newest.
 * - Current annotations merge by mark ID and edit/deletion timestamp.
 * - A removed tricky bit or deleted saved exercise stays removed unless it was saved again later.
 * - Practice sessions merge by ID: the copy whose note changed last wins, and a deleted session stays deleted.
 * - A music list status (Want to learn, Working on, Learned) keeps whichever
 *   was set last, on either device, including a timestamped removal.
 * - Preferences (Scale Studio and Long tones setups) take the code's value
 *   whole: they hold lists of choices, and combining two setups would make
 *   one nobody picked.
 * - Anything else, a setting, takes the code's value.
 */
export function merge(here:string|null,arriving:string,key=""){
  if(here===null||here===arriving)return arriving;
  if(WHOLE.some(rule=>rule.test(key)))return arriving;
  try{
    const old=JSON.parse(here),next=JSON.parse(arriving);
    if(/:annotations:v2$/.test(key)&&isObject(old)&&isObject(next)&&Array.isArray(old.marks)&&Array.isArray(next.marks)){
      const marks=new Map<string,unknown>(),sync:Record<string,unknown>={};
      for(const doc of [old,next]){
        const revisions=isObject(doc.sync)?doc.sync:{};
        const candidates=new Map<string,Record<string,unknown>>();
        for(const mark of doc.marks as unknown[])if(isObject(mark)&&typeof mark.id==="string")candidates.set(mark.id,mark);
        for(const id of new Set([...candidates.keys(),...Object.keys(revisions)])){
          const revision=isObject(revisions[id])?revisions[id]:{at:0};
          const existing=isObject(sync[id])?sync[id]:null;
          if(existing&&Number(existing.at)>Number(revision.at))continue;
          sync[id]=revision;
          if(revision.deleted)marks.delete(id);
          else if(candidates.has(id))marks.set(id,candidates.get(id));
        }
      }
      return JSON.stringify({...old,...next,marks:[...marks.values()],sync});
    }
    // Practice sessions (Nov 26): per session, the copy changed last wins. A note edit or a deletion carries editedAt;
    // with no edit on either side, the code's copy as before. Deletion markers are kept, so another device that still
    // has the session can't bring it back later either. Newest session first, the order the studio writes.
    if(key==="cookie:practice-sessions:v1"&&Array.isArray(old)&&Array.isArray(next)){
      const edited=(item:Record<string,unknown>)=>typeof item.editedAt==="number"?item.editedAt:0;
      const start=(item:Record<string,unknown>)=>Date.parse(String(item.startedAt))||0;
      const byId=new Map<string,Record<string,unknown>>();
      for(const item of [...old,...next]){
        if(!isObject(item))continue;
        const id=typeof item.id==="string"?item.id:JSON.stringify(item),existing=byId.get(id);
        if(existing&&edited(existing)>edited(item))continue;
        byId.set(id,item);
      }
      return JSON.stringify([...byId.values()].sort((a,b)=>start(b)-start(a)));
    }
    if(key==="cookie:tricky-bits:v1"&&Array.isArray(old)&&Array.isArray(next)){
      const bits=new Map<string,Record<string,unknown>>();
      // A removal marker (Nov 26) beats a bit added before it and loses to one saved again after it.
      const when=(item:Record<string,unknown>)=>Number(item.deleted===true?item.removedAt:item.addedAt)||0;
      for(const bit of [...old,...next])if(isObject(bit)&&typeof bit.id==="string"){
        const previous=bits.get(bit.id);
        if(bit.deleted===true||previous?.deleted===true){if(!previous||when(bit)>=when(previous))bits.set(bit.id,bit);continue}
        // Edited on either side (Nov 26): the copy changed last gives every field, so a mark taken off or a goal
        // cleared stays that way. Neither edited (older data): the code's copy wins field by field, as before.
        const edited=(item?:Record<string,unknown>)=>Number(item?.editedAt)||0;
        const base=!previous||(!edited(previous)&&!edited(bit))?{...previous,...bit}:edited(bit)>=edited(previous)?bit:previous;
        bits.set(bit.id,{...base,tempos:[...new Set([...(Array.isArray(previous?.tempos)?previous.tempos:[]),...(Array.isArray(bit.tempos)?bit.tempos:[])])].sort((a,b)=>Number(a)-Number(b))});
      }
      return JSON.stringify([...bits.values()]);
    }
    // Tempo history: per thing, per day, the higher tempo (a day practised on both devices keeps its best).
    if(key==="cookie:tempo-history:v1"&&isObject(old)&&isObject(next)){
      const lines:Record<string,unknown>={...old};
      for(const [id,line] of Object.entries(next)){
        const mine=old[id];if(!isObject(line))continue;
        if(!isObject(mine)){lines[id]=line;continue}
        const days:Record<string,number>={...(isObject(mine.days)?mine.days as Record<string,number>:{})};
        for(const [day,bpm] of Object.entries(isObject(line.days)?line.days:{}))days[day]=Math.max(Number(days[day])||0,Number(bpm)||0);
        lines[id]={...mine,...line,days};
      }
      return JSON.stringify(lines);
    }
    // Pitch traces: per note, combined like any list of records, then trimmed back to five (the steadiest plus
    // the newest), the same rule lib/pitchTraces.ts applies when it saves. Inlined so this file stays importable alone.
    if(key==="cookie:pitch-traces:v1"&&isObject(old)&&isObject(next)){
      const notes=combine(old,next) as Record<string,unknown>;
      for(const [midi,list] of Object.entries(notes))if(Array.isArray(list))notes[midi]=trimTraces(list.filter(isObject));
      return JSON.stringify(notes);
    }
    if(key==="cookie:tricky-bits:tallies:v1"&&isObject(old)&&isObject(next)){
      const tallies={...old};
      for(const [id,count] of Object.entries(next))tallies[id]=Math.max(Number(old[id])||0,Number(count)||0);
      return JSON.stringify(tallies);
    }
    return JSON.stringify(STATUS.test(key)?newest(old,next):combine(old,next));
  }catch{return arriving}
}

/** Stored whole: the code's copy replaces this device's. */
const WHOLE=[/:preferences:/];
/** `{id:{status,at}}`: per piece, the later change wins. */
const STATUS=/^cookie:(music-status|recipe-notes):v1$/;
function newest(here:unknown,arriving:unknown){
  if(!isObject(here)||!isObject(arriving))return arriving;
  const out:Record<string,unknown>={...here};
  for(const [id,entry] of Object.entries(arriving)){
    const mine=out[id];
    const mineAt=isObject(mine)&&typeof mine.at==="number"?mine.at:-Infinity,theirsAt=isObject(entry)&&typeof entry.at==="number"?entry.at:-Infinity;
    if(!(id in out)||theirsAt>=mineAt)out[id]=entry;
  }
  return out;
}

const isObject=(value:unknown):value is Record<string,unknown>=>typeof value==="object"&&value!==null&&!Array.isArray(value);
const TRACES_PER_NOTE=5;
function trimTraces(list:Record<string,unknown>[]){
  const at=(t:Record<string,unknown>)=>Number(t.at)||0,wobble=(t:Record<string,unknown>)=>Number(t.wobble)||0;
  if(list.length<=TRACES_PER_NOTE)return [...list].sort((a,b)=>at(a)-at(b));
  const steadiest=list.reduce((best,t)=>wobble(t)<wobble(best)||(wobble(t)===wobble(best)&&at(t)>at(best))?t:best);
  return [steadiest,...list.filter(t=>t!==steadiest).sort((a,b)=>at(b)-at(a)).slice(0,TRACES_PER_NOTE-1)].sort((a,b)=>at(a)-at(b));
}
/** Lists worth combining hold records or ids (names, or numbers like a book's pieces); a list of true/false is positional (ticks on a checklist). */
const isCollection=(list:unknown[])=>list.every(item=>typeof item==="string"||typeof item==="number"||isObject(item));
const identity=(item:unknown)=>isObject(item)&&typeof item.id==="string"?`id:${item.id}`:JSON.stringify(item);
const TIME_FIELDS=["at","startedAt","date","savedAt"];
const timeOf=(item:unknown)=>{
  if(!isObject(item))return null;
  const field=TIME_FIELDS.find(name=>name in item);
  const time=field?new Date(item[field] as string|number).getTime():NaN;
  return Number.isNaN(time)?null:time;
};

function combine(here:unknown,arriving:unknown):unknown{
  if(Array.isArray(here)&&Array.isArray(arriving)&&isCollection(here)&&isCollection(arriving)){
    // The code's copy of a record wins over this device's copy of the same
    // one, unless this device's copy is the newer.
    const byIdentity=new Map<string,unknown>();
    for(const item of [...here,...arriving]){
      const key=identity(item),existing=byIdentity.get(key),existingAt=timeOf(existing),at=timeOf(item);
      if(existing!==undefined&&existingAt!==null&&at!==null&&existingAt>at)continue;
      byIdentity.set(key,item);
    }
    const merged=[...byIdentity.values()];
    // Records with a time keep time order, in whichever direction the list
    // ran on this device (the order the studio writes it in).
    if(merged.length>1&&merged.every(item=>timeOf(item)!==null)){
      const sample=here.length>1?here:arriving;
      const newestFirst=sample.length>1&&timeOf(sample[0])!>timeOf(sample[sample.length-1])!;
      merged.sort((a,b)=>newestFirst?timeOf(b)!-timeOf(a)!:timeOf(a)!-timeOf(b)!);
    }
    return merged;
  }
  if(isObject(here)&&isObject(arriving)){
    const out:Record<string,unknown>={...here};
    for(const [key,value] of Object.entries(arriving))out[key]=key in here?combine(here[key],value):value;
    return out;
  }
  return arriving;
}

/**
 * What a snapshot holds, in the words the rest of the studio uses. Each key
 * lands in the first group whose rule matches; anything unmatched is a setting.
 */
const GROUPS:{id:string;en:string;zh:string;match:RegExp}[]=[
  {id:"saved",en:"Your lists and saved sets",zh:"你的列表和保存的组合",match:/-favorites$|^cookie:music-status|^cookie:scale-book:sets|^cookie:saved-exercises/},
  {id:"scales",en:"Scale Studio setup and tempos",zh:"音阶练习设置和速度",match:/^cookie:scale-book:(preferences|tempos)|^cookie:long-tones|^cookie:reichert:tempos|^cookie:key-exercise:articulation|^cookie:score-tempo/},
  {id:"practice",en:"Practice history, routine and timer",zh:"练习记录、日程和计时",match:/^cookie:practice-|^cookie:pomodoro|^cookie:tricky-bits/},
  {id:"pitch",en:"Pitch history and pitch tests",zh:"音准记录和音准测试",match:/^cookie:pitch-(history|traces)|^cookie:tendency-tests/},
  {id:"progress",en:"Lessons, books and roadmap",zh:"课程、练习曲集和路线图进度",match:/theory|^cookie:book-progress|^cookie:roadmap/},
  {id:"recipes",en:"Your recipe book notes",zh:"配方本里你的笔记",match:/^cookie:recipe-notes/},
  {id:"drawings",en:"Pencil drawings",zh:"铅笔标注",match:/:ink$|:annotations:v2$/},
  {id:"marks",en:"Notes and marks on scores",zh:"谱子上的笔记和记号",match:/:annotations|:notes$/},
  {id:"recent",en:"Recently opened",zh:"最近打开",match:/-recents$/},
];

export function describe(snapshot:Snapshot,zh:boolean){
  const counts=new Map<string,number>();
  for(const key of Object.keys(snapshot.data)){
    const id=GROUPS.find(group=>group.match.test(key))?.id??"settings";
    counts.set(id,(counts.get(id)??0)+1);
  }
  return [...GROUPS,{id:"settings",en:"Settings",zh:"设置"}]
    .filter(group=>counts.has(group.id))
    .map(group=>zh?group.zh:group.en);
}

/** One kind of stored data on this device, for the Sync devices page's "Stored on this device" card. */
export type StorageRow={id:string;label:string;keys:string[];chars:number};

/**
 * What this browser is holding, in the same groups a transfer code uses, plus the pencil drawings split by the score
 * or page they belong to (so one piece's markup can go without the rest). `chars` counts stored text, about bytes.
 * Offline music has its own card (it is files, not stored text), so its list is left out here.
 */
export function storageReport(zh:boolean,titleFor:(scoreId:string)=>string){
  const groups=new Map<string,StorageRow>(),pieces=new Map<string,StorageRow>();
  const names=[...GROUPS,{id:"settings",en:"Settings",zh:"设置"}];
  let keys:string[]=[];try{keys=Object.keys(localStorage).filter(key=>key.startsWith("cookie")&&!key.startsWith("cookie:offline-music"))}catch{/* storage blocked */}
  for(const key of keys){
    let value="";try{value=localStorage.getItem(key)??""}catch{/* unreadable */}
    const chars=key.length+value.length,id=GROUPS.find(group=>group.match.test(key))?.id??"settings",name=names.find(group=>group.id===id)!;
    const row=groups.get(id)??{id,label:zh?name.zh:name.en,keys:[],chars:0};row.keys.push(key);row.chars+=chars;groups.set(id,row);
    if(id==="drawings"){
      const scoreId=key.replace(/^cookie:/,"").replace(/:(annotations:v2|ink)$/,""),title=titleFor(scoreId);
      const piece=pieces.get(title)??{id:`drawings:${title}`,label:title,keys:[],chars:0};piece.keys.push(key);piece.chars+=chars;pieces.set(title,piece);
    }
  }
  const order=names.map(group=>group.id);
  return {groups:[...groups.values()].sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id)),drawings:[...pieces.values()].sort((a,b)=>b.chars-a.chars)};
}

/** Delete these stored keys from this device only. */
export function removeStored(keys:string[]){for(const key of keys){try{localStorage.removeItem(key)}catch{/* already gone */}}}
