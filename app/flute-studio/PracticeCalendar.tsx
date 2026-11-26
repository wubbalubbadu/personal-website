"use client";

import {useMemo,useState,useSyncExternalStore,type KeyboardEvent,type ReactNode} from "react";
import {useRepLog} from "./lib/repLog";
import {useLanguage} from "./i18n/LanguageContext";
import type {PracticeSession} from "./practice-data";
import "./practice-calendar.css";
import {PracticeIcon} from "./components/PracticeIcon";

/**
 * A month of practice, drawn from the sessions already being recorded.
 *
 * No new data and nothing to fill in: the history list below says what you
 * played, and this says whether you showed up. Those are different
 * questions, and the second one is the one you can only answer by seeing a
 * month at once.
 *
 * Intensity rather than a tick, because "practised" is not binary — five
 * minutes and ninety minutes are both days you practised, and a calendar
 * that treats them the same hides the shape of a month.
 *
 * Lives here rather than under practice/ because the home page shows the
 * same calendar. One component, so the two can never drift into looking
 * like different features.
 */
const dayKey = (value: number | string | Date) => new Date(value).toDateString();

// "Today" comes from the viewer's clock, which the server does not have: it
// renders in its own timezone, so near midnight it lit a different day than
// the browser and React reported a hydration mismatch. The server snapshot
// is null, so the grid is drawn only once the browser's date is known.
const noSubscription=()=>()=>{};
const useToday=()=>useSyncExternalStore(noSubscription,()=>new Date().toDateString(),()=>null);

/**
 * `onSelect`: My Studio picks a day to show its sessions beside the calendar (the home page leaves it off, and keeps the
 * hover read-out). `legend` adds a small key under the grid saying the colour is minutes practised.
 */
export function PracticeCalendar({sessions,selected=null,onSelect,legend=false,children}:{sessions:PracticeSession[];selected?:string|null;onSelect?:(day:string)=>void;legend?:boolean;/** Anything shown under the month, e.g. My Studio's totals. */children?:ReactNode}){
  const {t,lang}=useLanguage();
  // Offset in months from the current one; 0 is this month.
  const [offset,setOffset]=useState(0);
  const [peek,setPeek]=useState<string|null>(null);

  const todayKey=useToday(),repLog=useRepLog();
  const {cells,practisedDays,totalMinutes,monthLabel}=useMemo(()=>{
    if(!todayKey)return {cells:[],practisedDays:0,totalMinutes:0,monthLabel:""};
    const now=new Date(todayKey);
    const month=new Date(now.getFullYear(),now.getMonth()+offset,1);
    const minutesByDay=new Map<string,number>(),repsByDay=new Map<string,number>();
    for(const session of sessions){
      const key=dayKey(session.startedAt);
      minutesByDay.set(key,(minutesByDay.get(key)??0)+session.durationSeconds/60);
    }
    // Tallies count too: someone who logs reps and never runs the clock practised all the same.
    for(const [day,page] of Object.entries(repLog)){
      const [y,m,d]=day.split("-").map(Number);if(!y||!m||!d)continue;
      const reps=Object.values(page).reduce((total,entry)=>total+Object.values(entry.reps??{}).reduce((n,c)=>n+(Number(c)||0),0),0);
      if(reps>0){const key=dayKey(new Date(y,m-1,d));repsByDay.set(key,(repsByDay.get(key)??0)+reps)}
    }
    const daysInMonth=new Date(month.getFullYear(),month.getMonth()+1,0).getDate();
    // Monday-first, which is how a practice week reads.
    const lead=(new Date(month.getFullYear(),month.getMonth(),1).getDay()+6)%7;
    const today=dayKey(now);
    const cells:{key:string;day:number|null;minutes:number;reps:number;isToday:boolean}[]=[];
    for(let i=0;i<lead;i+=1)cells.push({key:`lead-${i}`,day:null,minutes:0,reps:0,isToday:false});
    let practisedDays=0,totalMinutes=0;
    for(let day=1;day<=daysInMonth;day+=1){
      const date=new Date(month.getFullYear(),month.getMonth(),day);
      const key=dayKey(date);
      // Any practice counts: a short session (under half a minute) used to round to 0 and leave the day uncoloured, while
      // the day's list said "1 min" (Nov 23). A day with any clock time is at least 1 minute.
      const raw=minutesByDay.get(key)??0,minutes=raw>0?Math.max(1,Math.round(raw)):0,reps=repsByDay.get(key)??0;
      if(minutes>0||reps>0)practisedDays+=1;
      totalMinutes+=minutes;
      cells.push({key,day,minutes,reps,isToday:key===today});
    }
    return {
      cells,practisedDays,totalMinutes,
      monthLabel:month.toLocaleDateString(lang==="zh"?"zh-CN":"en-US",{month:"long",year:"numeric"}),
    };
  },[sessions,repLog,offset,lang,todayKey]);

  // Four bands, not a gradient: the eye reads "more than yesterday" from a
  // step far better than from a slightly darker green.
  // A day's practice = clock minutes plus tallied reps, each rep counted as half a minute (a tallied rep is
  // usually one run of a short passage), so a reps-only day shades like a clocked one.
  const level=(cell:{minutes:number;reps:number})=>{const amount=cell.minutes+cell.reps*.5;return amount===0?0:amount<15?1:amount<40?2:3};
  const describe=(cell:{day:number|null;minutes:number;reps:number})=>[cell.minutes?t.practicePage.calendarMinutes(cell.minutes):"",cell.reps?(lang==="zh"?`${cell.reps} 次`:`${cell.reps} ${cell.reps===1?"rep":"reps"}`):""].filter(Boolean).join(" · ");
  const weekdays=lang==="zh"?["一","二","三","四","五","六","日"]:["M","T","W","T","F","S","S"];

  return <section className="practice-card calendar-card" aria-labelledby="calendar-title">
    {/* The heading IS the month. It used to read "This month" with the
        real month repeated beside it, which stopped being true the moment
        you pressed the back arrow. */}
    <div className="practice-card__heading">
      <h2 id="calendar-title">{monthLabel}</h2>
      <div className="calendar-card__nav">
        <button type="button" aria-label={t.practicePage.calendarPrev} onClick={()=>setOffset(value=>value-1)}><PracticeIcon name="previous"/></button>
        <button type="button" aria-label={t.practicePage.calendarNext} disabled={offset>=0} onClick={()=>setOffset(value=>value+1)}><PracticeIcon name="next"/></button>
      </div>
    </div>
    <div className="calendar-grid" role="grid" aria-label={monthLabel}>
      {weekdays.map((label,index)=><span className="calendar-grid__weekday" key={`${label}-${index}`} aria-hidden="true">{label}</span>)}
      {cells.map(cell=>cell.day===null
        ?<span className="calendar-grid__cell is-empty" key={cell.key} aria-hidden="true"/>
        :<span
          key={cell.key}
          className={`calendar-grid__cell${cell.isToday?" is-today":""}${selected===cell.key?" is-selected":""}${onSelect?" is-pickable":""}`}
          data-level={level(cell)}
          role={onSelect?"button":"gridcell"}
          aria-label={cell.minutes||cell.reps?`${cell.day}: ${describe(cell)}`:`${cell.day}`}
          {...(onSelect?{
            // Any day can be picked, practised or not: an empty day answers "nothing that day".
            tabIndex:0,"aria-pressed":selected===cell.key,
            onClick:()=>onSelect(cell.key),
            onKeyDown:(e:KeyboardEvent)=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();onSelect(cell.key)}},
          }:cell.minutes||cell.reps?{
            // Only days you actually practised are worth landing on — an
            // empty square has nothing to read out, and making all thirty
            // focusable would bury the rest of the page in tab stops.
            tabIndex:0,
            onMouseEnter:()=>setPeek(`${cell.day} · ${describe(cell)}`),
            onMouseLeave:()=>setPeek(null),
            onFocus:()=>setPeek(`${cell.day} · ${describe(cell)}`),
            onBlur:()=>setPeek(null),
          }:{})}
        >{cell.day}</span>)}
    </div>
    {/* Reads out under the grid rather than as a native tooltip — those
        arrive late, sit wherever the OS puts them, and cannot be styled. */}
    {legend&&<div className="calendar-card__legend" aria-hidden="true">
      <span>{lang==="zh"?"少":"Less"}</span>{[0,1,2,3].map(n=><i key={n} data-level={n}/>)}<span>{lang==="zh"?"多":"More"}</span>
    </div>}
    {!onSelect&&<p className="calendar-card__summary">
      {peek??(practisedDays
        ?`${t.practicePage.calendarDaysPractised(practisedDays)} · ${t.practicePage.calendarMinutes(totalMinutes)}`
        :t.practicePage.calendarEmpty)}
    </p>}
    {children}
  </section>;
}
