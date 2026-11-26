export type PracticeSession={id:string;itemId:string;itemType:"repertoire"|"exercise"|"etude"|"method"|"warm-up"|"focus";title:string;startedAt:string;endedAt:string;durationSeconds:number;reflection:string;/** When the note was last changed (Nov 26): Device transfer keeps the newer copy of a session. */editedAt?:number};
export const sessionsKey="cookie:practice-sessions:v1";
/** Saved lists can come back damaged (an old version, a half-finished write, a bad transfer file): keep only entries
 *  shaped like the thing, so one bad value never takes a page down (Nov 26: a list of numbers broke Home and Practice). */
const isRecord=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value);
function parseList<T>(text:string|null,valid:(item:Record<string,unknown>)=>boolean):T[]{
  try{const saved:unknown=JSON.parse(text??"[]");return Array.isArray(saved)?saved.filter(item=>isRecord(item)&&valid(item)) as T[]:[]}catch{return []}
}
const readList=<T,>(key:string,valid:(item:Record<string,unknown>)=>boolean)=>{try{return parseList<T>(localStorage.getItem(key),valid)}catch{return []}};
/** A session needs a real start time and a length of zero or more seconds: a negative or broken length would pull the
 *  minute totals down or print "NaN min" (Nov 26). */
const isSession=(s:Record<string,unknown>)=>typeof s.id==="string"&&typeof s.startedAt==="string"&&!Number.isNaN(Date.parse(s.startedAt))&&typeof s.durationSeconds==="number"&&Number.isFinite(s.durationSeconds)&&s.durationSeconds>=0;
/** The session log from its saved text, damaged entries dropped. */
export const parseSessions=(text:string|null)=>parseList<PracticeSession>(text,isSession);
export function readSessions(){return readList<PracticeSession>(sessionsKey,isSession)}
/** A deleted session leaves this marker in the log (Nov 26), so Device transfer from a device that still has the session
 *  can't bring it back. Readers skip it: it has no length, so it never passes isSession. */
export type SessionTombstone={id:string;startedAt:string;deleted:true;editedAt:number};
const isTombstone=(s:Record<string,unknown>)=>s.deleted===true&&typeof s.id==="string"&&typeof s.editedAt==="number";
export const parseSessionTombstones=(text:string|null)=>parseList<SessionTombstone>(text,isTombstone);
/** Saves the log, keeping the deletion markers of sessions that are not in it (newest marker per session). */
export function writeSessions(sessions:PracticeSession[],deleted:SessionTombstone[]=[]){
  const kept=new Set(sessions.map(session=>session.id)),marks=new Map<string,SessionTombstone>();
  for(const mark of [...readList<SessionTombstone>(sessionsKey,isTombstone),...deleted])
    if(!kept.has(mark.id)&&mark.editedAt>=(marks.get(mark.id)?.editedAt??-Infinity))marks.set(mark.id,mark);
  localStorage.setItem(sessionsKey,JSON.stringify([...sessions,...marks.values()]));
}

export type RoutineItem={id:string;text:string;doneOn?:string;ref?:string};
export const routineKey="cookie:practice-routine";
export function readRoutine(){return readList<RoutineItem>(routineKey,item=>typeof item.id==="string"&&typeof item.text==="string")}
/** Completion belongs to the local practice day, not a UTC date. */
export function practiceDay(time:number|string=Date.now()){const day=new Date(time);return `${day.getFullYear()}-${String(day.getMonth()+1).padStart(2,"0")}-${String(day.getDate()).padStart(2,"0")}`}
export function migrateRoutine(items:(RoutineItem&{done?:boolean})[],today:string):RoutineItem[]{return items.map(({done,...item})=>({...item,...(!item.doneOn&&done?{doneOn:today}:{})}))}
/** Only saved sessions count, so a discarded clock stretch never completes an item. */
export function routineForDay(items:RoutineItem[],sessions:PracticeSession[],today:string):RoutineItem[]{
  // Each session today ticks one step for its piece or exercise, so two steps with the same name need two sessions.
  const left=new Map<string,number>();
  for(const session of sessions)if(practiceDay(session.endedAt)===today)left.set(session.itemId,(left.get(session.itemId)??0)+1);
  const routine=migrateRoutine(items,today);
  for(const item of routine)if(item.ref&&item.doneOn===today&&left.get(item.ref))left.set(item.ref,left.get(item.ref)!-1);
  return routine.map(item=>{
    if(!item.ref||item.doneOn===today||!left.get(item.ref))return item;
    left.set(item.ref,left.get(item.ref)!-1);
    return {...item,doneOn:today};
  });
}
