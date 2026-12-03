"use client";
import {ItemCard} from "../components/ItemCard";
import {usePrivateMusic} from "../lib/privateMusic";

import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {flushSync} from "react-dom";
import {useLanguage} from "../i18n/LanguageContext";
import {activeBits,useTrickyBits} from "../lib/trickyBits";
import {PassagesList} from "./PassagesList";
import {readRoutine,readSessions,routineKey,type PracticeSession} from "../practice-data";
import {useRecents} from "../lib/storage";
import {useStatusEntries,STATUS_LABELS,STATUS_TONES} from "../lib/musicStatus";
import {readScaleSets,scaleSetsEvent,type ScaleSet} from "../exercises/scales/saved-sets";
import {daysUntil,useDeadlines,type Deadline} from "../lib/deadlines";
import {mockPool} from "../lib/mockAuditions";
import {composerName,fullTitle,hasTag,tagName} from "../../../content/music-library";
import {tagTone} from "../lib/tagTone";
import {DeadlineDialog} from "./DeadlineDialog";
import {repDay,repTotals,repsOnDay,useRepLog} from "../lib/repLog";
import {gettingFaster,useTempoHistory} from "../lib/tempoHistory";
import {TempoTrend,shortDay} from "../components/TempoTrend";
import {StatusButton} from "../components/StatusButton";
import {musicLibrary as publicMusic,libraryShelf as publicShelf} from "../../../content/music-library";
import {exerciseCatalog} from "../../../content/exercise-catalog";
import {PracticeCalendar} from "../PracticeCalendar";
import {PitchTendencies} from "./PitchTendencies";
import {type SuggestItem} from "./SuggestField";
import {PracticeCard,type RoutineItem} from "./PracticeCard";
import {PracticeIcon} from "../components/PracticeIcon";
import {removeKeepingFocus} from "../lib/focusTrap";
import {deleteSession,restoreSession,setSessionNote} from "../lib/practiceClock";
import {storedReadable} from "../lib/storeGuard";
import melodyList from "../../../content/melodies.json";
import "./practice-page.css";

const dayMs=86400000;
const dateKey=(value:Date)=>value.toDateString();

/** Consecutive days up to today, and the longest run in the past year. */
function streaks(active:Set<string>,now:number){
  let current=0,cursor=new Date(now);
  while(active.has(dateKey(cursor))){current+=1;cursor=new Date(cursor.getTime()-dayMs)}
  let longest=0,run=0;
  for(let i=364;i>=0;i-=1){
    if(active.has(dateKey(new Date(now-i*dayMs)))){run+=1;longest=Math.max(longest,run)}
    else run=0;
  }
  return {current,longest};
}
/** `ref` is a library id when the step was picked rather than typed, so a
 *  routine step can link back to the thing it is asking you to play. */
type StudioListItem={id:string;title:string;composer:string;viewerPath:string|null};



/** A log length: "45 s" under a minute, "12 min", "1 h 5 min". */
function logLength(seconds:number,zh:boolean){
  if(seconds<60)return zh?`${seconds} 秒`:`${seconds} s`;
  const minutes=Math.round(seconds/60),h=Math.floor(minutes/60),m=minutes%60;
  if(!h)return zh?`${m} 分钟`:`${m} min`;
  return zh?`${h} 小时${m?` ${m} 分钟`:""}`:`${h} h${m?` ${m} min`:""}`;
}

export default function PracticePage(){
  const privateMusic=usePrivateMusic();
  const libraryShelf=[...publicShelf,...privateMusic.items];
  const musicLibrary=[...publicMusic,...privateMusic.items];
  const {t,lang}=useLanguage(),zh=lang==="zh",{bits:trickyBits}=useTrickyBits();
  const [routine,setRoutine]=useState<RoutineItem[]>([]);
  // The calendar day whose sessions show.
  const [day,setDay]=useState<string|null>(null),[removed,setRemoved]=useState<PracticeSession|null>(null);
  // The session whose note is being written in the day panel, and the text so far.
  const [noteFor,setNoteFor]=useState<{id:string;text:string}|null>(null);
  // A note being typed is saved if the tab is closed, reloaded or put away mid-sentence (Nov 26); it used to be saved only
  // when the box lost focus, which a closing tab never does.
  useEffect(()=>{
    if(!noteFor)return;
    const save=()=>setSessionNote(noteFor.id,noteFor.text);
    const hidden=()=>{if(document.hidden)save()};
    window.addEventListener("pagehide",save);document.addEventListener("visibilitychange",hidden);
    return()=>{window.removeEventListener("pagehide",save);document.removeEventListener("visibilitychange",hidden)};
  },[noteFor]);
  // Leaving for another studio page without tapping elsewhere first (the browser's Back) unmounts the box without a blur.
  const openNote=useRef(noteFor);
  useEffect(()=>{openNote.current=noteFor},[noteFor]);
  useEffect(()=>()=>{const note=openNote.current;if(note)setSessionNote(note.id,note.text)},[]);
  const [sessions,setSessions]=useState<PracticeSession[]>([]);
  // Captured once on mount rather than read during render: "today" is a
  // clock read, and rendering has to be pure for the same input.
  const [now,setNow]=useState(0);
  // Both already exist and are already written to — the score viewer records
  // every piece it opens, and the star control writes favourites. Nothing
  // was reading them back anywhere you could actually browse.
  const {ids:recentIds}=useRecents("music",10);
  const listEntries=useStatusEntries();
  const deadlines=useDeadlines();
  // The deadline being edited: null is closed, "new" is a new one.
  const [editing,setEditing]=useState<Deadline|"new"|null>(null);
  // Which of the lower shelves (Want to learn, Learned, Recently opened) are open.
  // Each section shows one row (up to ROW cards); "Show all" opens the rest. Nothing folds to a bare heading.
  const ROW=5;
  const [showAll,setShowAll]=useState<Record<string,boolean>>({});
  const moreToggle=(key:string,count:number)=>count>ROW&&<button type="button" className="text-action" aria-expanded={!!showAll[key]} onClick={()=>setShowAll(all=>({...all,[key]:!all[key]}))}>{showAll[key]?(zh?"收起":"Show fewer"):(zh?`全部 ${count} 个`:`Show all ${count}`)}</button>;
  const firstRow=<T,>(key:string,list:T[])=>showAll[key]?list:list.slice(0,ROW);
  // Saved Scale Studio sets can be Fundamentals items ("Thirds in D", not just "Scale Studio").
  const [scaleSets,setScaleSets]=useState<ScaleSet[]>([]);
  useEffect(()=>{
    const sync=()=>setScaleSets(readScaleSets());
    sync();
    window.addEventListener(scaleSetsEvent,sync);window.addEventListener("storage",sync);
    return()=>{window.removeEventListener(scaleSetsEvent,sync);window.removeEventListener("storage",sync)};
  },[]);

  useEffect(()=>{
    // Routine and sessions both live in localStorage, which is not readable
    // during SSR — so they are read once after hydration rather than as
    // initial state, which is what this rule is warning about.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNow(Date.now());
    setRoutine(readRoutine());
    const update=()=>setSessions(readSessions());
    update();
    // Another tab changed the routine (Nov 26): take its list, so an edit here never saves an older copy over it.
    const routineChanged=(event:StorageEvent)=>{if(event.key===routineKey||event.key===null)setRoutine(readRoutine())};
    window.addEventListener("cookie:practice-updated",update);window.addEventListener("storage",routineChanged);
    return()=>{window.removeEventListener("cookie:practice-updated",update);window.removeEventListener("storage",routineChanged)};
  },[]);

  function saveRoutine(next:RoutineItem[]){setRoutine(next);if(!storedReadable(routineKey,"list"))return;try{localStorage.setItem(routineKey,JSON.stringify(next))}catch{/* Storage full or disabled: the list still changes on screen. */}}


  const itemTypeLabels:Record<PracticeSession["itemType"],string>={repertoire:t.library.repertoire,exercise:t.library.exercise,etude:t.library.etude,method:t.library.method,"warm-up":t.library.warmup,focus:t.pomodoro.focus};
  // The same numbers the landing page used to show. They belong here —
  // this is the page about your practice — and they are rendered as a
  // quiet row rather than four oversized figures.
  /** Some practice is never "0 min": the calendar and the day's list both round a short session up to 1. */
  const atLeastAMinute=(minutes:number)=>minutes>0?Math.max(1,Math.round(minutes)):0;
  const minutesOn=(match:(key:string)=>boolean)=>atLeastAMinute(
    sessions.filter(session=>match(dateKey(new Date(session.startedAt))))
      .reduce((total,session)=>total+session.durationSeconds,0)/60);
  const today=dateKey(new Date(now));
  const weekKeys=new Set(Array.from({length:7},(_,i)=>dateKey(new Date(now-i*dayMs))));
  const run=streaks(new Set(sessions.map(session=>dateKey(new Date(session.startedAt)))),now);
  const stats=[
    {label:zh?"今天":"Today",value:minutesOn(key=>key===today),unit:zh?"分钟":"min"},
    {label:zh?"本周":"This week",value:minutesOn(key=>weekKeys.has(key)),unit:zh?"分钟":"min"},
    {label:zh?"连续":"Streak",value:run.current,unit:zh?"天":run.current===1?"day":"days"},
    {label:zh?"最长":"Best",value:run.longest,unit:zh?"天":run.longest===1?"day":"days"},
  ];
  // Ids are all the stores keep, so titles come from the library — which
  // already contains the exercises as well as the pieces.
  const exerciseItems:StudioListItem[]=exerciseCatalog.map(item=>({id:item.id,title:zh?item.zhTitle:item.title,composer:zh?"练习":"Exercise",viewerPath:item.href}));
  // Scale Studio setups go on lists as saved sets (scale-set:<id>), each its own entry like a study in a book.
  const setItems:StudioListItem[]=scaleSets.map(set=>({id:`scale-set:${set.id}`,title:set.name,composer:zh?"音阶工作室":"Scale Studio",viewerPath:`/flute-studio/exercises/scales?set=${encodeURIComponent(set.id)}`}));
  // Daily exercises go on lists one by one (melody:<id>, Dec 2), like the studies in a book.
  const melodyItems:StudioListItem[]=melodyList.map(m=>({id:`melody:${m.id}`,title:m.title,composer:m.composer,viewerPath:`/flute-studio/exercises/daily?melody=${m.id}`}));
  const byId=new Map<string,StudioListItem>([...musicLibrary,...libraryShelf.filter(item=>item.bookCount)].map(item=>[item.id,{...item,title:fullTitle(item,zh)}] as [string,StudioListItem]).concat(exerciseItems.map(item=>[item.id,item])).concat(setItems.map(item=>[item.id,item])).concat(melodyItems.map(item=>[item.id,item] as [string,StudioListItem])));
  const recentItems=recentIds.map(id=>byId.get(id)).filter((item):item is StudioListItem=>!!item);
  // Your lists in the order you would pick up from: working on, want to learn, learned.
  const listItems=(["working","want","learned"] as const)
    .flatMap(status=>listEntries.filter(entry=>entry.status===status).map(entry=>({entry,item:byId.get(entry.id)})))
    .filter((row):row is {entry:typeof listEntries[number];item:StudioListItem}=>!!row.item);

  const findable:SuggestItem[]=[...exerciseItems,...musicLibrary,...scaleSets.map(set=>({id:`scale-set:${set.id}`,title:set.name,composer:zh?"音阶工作室":"Scale Studio"}))];
  // Private pieces on a list resolve once the access code has unlocked them; until then say so rather than look empty.
  const restoring=privateMusic.loading&&listEntries.some(entry=>!byId.has(entry.id));
  const statusLabel=(status:"working"|"want"|"learned")=>zh?STATUS_LABELS[status].zh:({working:"Working on",want:"Want to learn",learned:"Learned"})[status];
  /** When you last logged practice on it (a book counts its numbered pieces). Plain words, no colour: a piece you are
   *  sure of does not need playing every day, so this is information, not a warning. */
  const lastPractised=(id:string)=>{
    const times=sessions.filter(session=>session.itemId===id||session.itemId.startsWith(`${id}-no-`)).map(session=>new Date(session.startedAt).getTime());
    if(!times.length||!now)return null;
    const days=Math.floor((new Date(today).getTime()-new Date(dateKey(new Date(Math.max(...times)))).getTime())/dayMs);
    if(days<=0)return zh?"今天练过":"Practised today";
    if(days===1)return zh?"昨天练过":"Practised yesterday";
    if(days<14)return zh?`${days} 天前练过`:`Practised ${days} days ago`;
    return zh?`${Math.round(days/7)} 周前练过`:`Practised ${Math.round(days/7)} weeks ago`;
  };
  const workingRows=listItems.filter(row=>row.entry.status==="working");
  // A passage's piece, by name (a book's number with its book), or a plain note while private music is locked.
  const passageTitle=(bit:{pieceId:string})=>{
    const item=musicLibrary.find(entry=>entry.id===bit.pieceId);
    if(!item)return privateMusic.unlocked||privateMusic.loading?bit.pieceId:(zh?"私人乐谱（未解锁）":"Private piece (locked)");
    return fullTitle(item,zh);
  };
  /** A tally keeps the words it was counted in; a passage ("tricky:" or "passage:<piece>:<from>-<to>") is named again in the current language. */
  const tallyTitle=(row:{key:string;title:string})=>{
    const match=/^(?:tricky|passage):(.+):(\d+)-(\d+)$/.exec(row.key);
    if(!match||!musicLibrary.some(entry=>entry.id===match[1]))return row.title;
    const label=match[2]===match[3]?match[2]:zh?`${match[2]} 至 ${match[3]}`:`${match[2]} to ${match[3]}`,title=passageTitle({pieceId:match[1]});
    return zh?`《${title}》第 ${label} 小节`:`${title}, bars ${label}`;
  };
  const activeTricky=activeBits(trickyBits);
  /** The fold button that is a shelf's heading: its name, its count, a chevron. */
  /** A section's heading: its name and how many are in it. */
  const shelfHeading=(label:string,count:number,id?:string)=><h2 className="home-preview__group shelf__title" id={id}>{label}<small>{count}</small></h2>;
  /** A section's way out to its full page, beside the heading (the heading itself folds, so it can't be the link). */
  const sectionLink=(href:string,label:string)=><Link className="section-head__action" href={href}>{label}</Link>;
  // The three reference lists as stacks; one opens at a time. The browser animates the change (view transitions) where
  // it can: the top card glides into the grid and the rest fan out; elsewhere it simply switches.
  const stackLists=[
    {key:"want",label:statusLabel("want"),href:"/flute-studio/music?list=want",items:listItems.filter(row=>row.entry.status==="want").map(row=>row.item)},
    {key:"learned",label:statusLabel("learned"),href:"/flute-studio/music?list=learned",items:listItems.filter(row=>row.entry.status==="learned").map(row=>row.item)},
    {key:"recent",label:zh?"最近打开":"Recently opened",href:null as string|null,items:recentItems.slice(0,10)},
  ];
  const [openStack,setOpenStack]=useState<string|null>(null);
  const openStackList=stackLists.find(list=>list.key===openStack&&list.items.length)??null;
  const cardName=(list:string,id:string)=>`stack-${list}-${id}`.replace(/[^a-zA-Z0-9-]/g,"-");
  const toggleStack=(key:string)=>{
    const change=()=>flushSync(()=>setOpenStack(current=>current===key?null:key));
    type Transition={ready?:Promise<unknown>;finished?:Promise<unknown>};
    const start=(document as Document&{startViewTransition?:(update:()=>void)=>Transition}).startViewTransition;
    if(start&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
      // Tapping again mid-animation skips the first one, which rejects its promises: expected, not an error (Nov 26).
      const transition=start.call(document,change);
      transition?.ready?.catch(()=>{});transition?.finished?.catch(()=>{});
    }else change();
  };
  // Deadlines still ahead (today counts), soonest first; the rest fold away under Past.
  const upcoming=now?deadlines.filter(item=>daysUntil(item.date,now)>=0):[];
  const past=now?deadlines.filter(item=>daysUntil(item.date,now)<0).reverse():[];
  const whenLabel=(date:string)=>{
    const days=daysUntil(date,now);
    if(days===0)return zh?"今天":"Today";
    if(days===1)return zh?"明天":"Tomorrow";
    if(days>0&&days<15)return zh?`${days} 天后`:`in ${days} days`;
    const [y,m,d]=date.split("-").map(Number);
    return new Date(y,m-1,d).toLocaleDateString(zh?"zh-CN":"en-US",{month:"short",day:"numeric"});
  };
  // A deadline's piece shows which list it is on, with the same dot as everywhere else (no dot: on no list).
  const statusOf=new Map(listEntries.map(entry=>[entry.id,entry.status]));
  const statusDot=(id:string)=>{const status=statusOf.get(id);return status?<i className="status-dot" data-tone={STATUS_TONES[status]} aria-label={statusLabel(status)}/>:<i className="status-dot status-dot--none" aria-hidden="true"/>};
  const deadlinePieces:SuggestItem[]=musicLibrary.filter(item=>!hasTag(item,"exercise")).map(item=>({id:item.id,title:fullTitle(item,zh),composer:composerName(item.composer,zh)}))
    // By name, numbers as numbers, so a book reads No. 1, 2 ... 10 rather than the catalog's 1, 10, 11 ... 2.
    .sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true,sensitivity:"base"}));
  const deadlineCard=(deadline:Deadline)=><article className="deadline-card" key={deadline.id}>
    <div className="deadline-card__head">
      <button type="button" className="deadline-card__name" onClick={()=>setEditing(deadline)} aria-label={zh?`编辑 ${deadline.name}`:`Edit ${deadline.name}`}>{deadline.name}</button>
      <span className="deadline-card__end">
        {/* A mock audition needs at least two excerpts to draw from, and only makes sense before the day. */}
        {daysUntil(deadline.date,now)>=0&&mockPool(deadline.pieces,musicLibrary).length>1&&<Link className="section-head__action" href={`/flute-studio/practice/mock?deadline=${encodeURIComponent(deadline.id)}`}>{zh?"模拟考试":"Mock audition"}</Link>}
        <span className="deadline-card__when">{whenLabel(deadline.date)}</span>
      </span>
    </div>
    {deadline.pieces.length>0&&<ul className="deadline-card__pieces">
      {deadline.pieces.map(id=>{const item=byId.get(id);return item&&<li key={id}>
        {item.viewerPath?<Link className="piece-chip" href={item.viewerPath}>{statusDot(id)}{item.title}</Link>:<span className="piece-chip">{statusDot(id)}{item.title}</span>}
      </li>})}
    </ul>}
  </article>;
  // Only the kinds worth telling apart get a pill: an exercise, an etude, an orchestral excerpt. Repertoire gets none.
  const kindOf=(id:string)=>{
    if(exerciseItems.some(entry=>entry.id===id))return "exercise";
    const entry=[...musicLibrary,...libraryShelf].find(candidate=>candidate.id===id);
    return entry?(["exercise","etude","excerpt"] as const).find(kind=>hasTag(entry,kind))??null:null;
  };
  // The tag a Working on tile wears and takes its tint from: its kind if it has one, else the piece's first Library
  // tag (Classical, Folk, Pop...), so a piece without a kind still gets its colour (Nov 18).
  const tagOf=(id:string)=>{
    const kind=kindOf(id);if(kind)return kind;
    const entry=[...musicLibrary,...libraryShelf].find(candidate=>candidate.id===id);
    return entry?.tags.find(tag=>tag.trim())??null;
  };
  /** The tint a piece's tiles wear anywhere on this page (Working on, the list stacks, Tricky bits). */
  const toneFor=(id:string)=>{const tag=tagOf(id);return tag?tagTone(tag):undefined};
  const workingCard=(item:StudioListItem)=>{
    const forDeadline=upcoming.find(deadline=>deadline.pieces.includes(item.id)),kind=tagOf(item.id);
    const meta=lastPractised(item.id)??"";
    const body=<><b>{item.title}</b><small>{composerName(item.composer,zh)}</small>{meta&&<small className="working-card__meta">{meta}</small>}
      {(kind||forDeadline)&&<span className="working-card__pills">
        {kind&&<span className="tag-pill" data-tone={tagTone(kind)}>{tagName(kind[0].toUpperCase()+kind.slice(1),zh)}</span>}
        {forDeadline&&<span className="tag-pill" data-tone="lilac">{forDeadline.name}</span>}
      </span>}</>;
    return <ItemCard as="li" key={item.id} className="working-card" data-tone={toneFor(item.id)}>
      {item.viewerPath?<Link className="item-card__body" href={item.viewerPath}>{body}</Link>:<span className="item-card__body is-disabled">{body}</span>}
      {/* The Library's list button, not a trash can: taking a piece off a list deletes nothing, and the same menu
          can move it to Learned. */}
      <span className="working-card__list"><StatusButton id={item.id} zh={zh} compact/></span>
    </ItemCard>;
  };
  // The day picked on the calendar (today until you pick another) and what was practised then.
  const shownDay=day??(now?today:null);
  const daySessions=shownDay?sessions.filter(session=>dateKey(new Date(session.startedAt))===shownDay):[];
  const dayMinutes=atLeastAMinute(daySessions.reduce((sum,session)=>sum+session.durationSeconds,0)/60);
  // Repetitions you counted (Scale Studio, tricky bits): that day's, and every day added up.
  const repLog=useRepLog();
  // Tempos that have gone up over a week or more (lib/tempoHistory.ts), biggest gain first.
  const allFaster=gettingFaster(useTempoHistory()),faster=showAll.faster?allFaster:allFaster.slice(0,ROW);
  const dayReps=shownDay?repsOnDay(repLog,repDay(new Date(shownDay).getTime())):[];
  const allTallies=repTotals(repLog),mostPractised=showAll.tallies?allTallies:allTallies.slice(0,ROW);
  // Where your time goes, from every logged session: by kind of practice. Free practice on the clock, and anything
  // not tied to a piece or exercise, is "Other".
  const TIME_KINDS=[
    {key:"scales",en:"Scales",zh:"音阶",tone:"blue"},{key:"exercise",en:"Exercises",zh:"练习",tone:"sage"},
    {key:"repertoire",en:"Repertoire",zh:"曲目",tone:"lavender"},{key:"etude",en:"Etudes",zh:"练习曲",tone:"sand"},
    {key:"other",en:"Other",zh:"其他",tone:"grey"},
  ] as const;
  const kindOfSession=(session:PracticeSession)=>/^scale/.test(session.itemId)?"scales":session.itemType==="exercise"||session.itemType==="warm-up"?"exercise":session.itemType==="repertoire"?"repertoire":session.itemType==="etude"||session.itemType==="method"?"etude":"other";
  const totalSeconds=sessions.reduce((sum,session)=>sum+session.durationSeconds,0);
  const timeByKind=TIME_KINDS.map(kind=>({...kind,seconds:sessions.filter(session=>kindOfSession(session)===kind.key).reduce((sum,session)=>sum+session.durationSeconds,0)})).filter(kind=>kind.seconds>0);
  // A few seconds of practice rounds to "0 min", which reads as nothing logged; say "under 1" instead (Nov 25).
  const minutesText=(seconds:number)=>seconds>0&&seconds<30?(zh?"不到 1":"under 1"):String(Math.round(seconds/60));
  const averageMinutes=minutesText(sessions.length?totalSeconds/sessions.length:0),longestMinutes=minutesText(Math.max(0,...sessions.map(session=>session.durationSeconds)));
  const hoursText=totalSeconds>=3600?(zh?`${(totalSeconds/3600).toFixed(1)} 小时`:`${(totalSeconds/3600).toFixed(1)} h`):(zh?`${minutesText(totalSeconds)} 分钟`:`${minutesText(totalSeconds)} min`);
  const atTempos=(reps:Record<string,number>)=>Object.entries(reps).filter(([,count])=>count>0).sort((a,b)=>Number(a[0])-Number(b[0])).map(([tempo,count])=>zh?`${tempo} 速度 ${count} 次`:`${count} at ${tempo}`).join(" · ");

  // Adding a deadline sits with the music it is for: beside Coming up, or beside Working on before there is one.
  const addDeadline=<button type="button" className="section-head__action" onClick={()=>setEditing("new")}>{zh?"+ 截止日期":"+ Deadline"}</button>;
  return <main className="practice-page">
    <div className="practice-page__content">
      <header className="practice-page__header" data-tab-title>
        <h1>{t.practicePage.title}</h1>
      </header>

      {/* Two labelled bands: getting a practice going (timer, routine, your music), then what the practice shows. */}
      <PracticeCard routine={routine} zh={zh} findable={findable} onRoutine={saveRoutine}
        lookup={id=>{const item=byId.get(id);return item?{viewerPath:item.viewerPath,isExercise:exerciseItems.some(entry=>entry.id===id)}:undefined}}
        labels={{title:zh?"练习计时":"Practice timer",start:t.pomodoro.start,pause:t.pomodoro.pause,resume:t.pomodoro.resume,markDone:t.practicePage.markStepDone,remove:t.practicePage.removeStep,addAria:t.practicePage.routineAddAria}}/>
      {/* Coming up: only there when a deadline is. Each piece is a pill straight into its score. */}
      {upcoming.length>0&&<section id="coming-up" className="deadlines" aria-label={zh?"即将到来":"Coming up"}>
        <div className="section-head">{shelfHeading(zh?"即将到来":"Coming up",upcoming.length)}{addDeadline}</div>
        {upcoming.map(deadlineCard)}
      </section>}
      {past.length>0&&<details className="deadlines deadlines--past">
        <summary>{zh?`已过去 (${past.length})`:`Past (${past.length})`}</summary>
        {past.map(deadlineCard)}
      </details>}
      {editing&&<DeadlineDialog deadline={editing==="new"?null:editing} pieces={deadlinePieces} zh={zh}
        statuses={Object.fromEntries(listEntries.map(entry=>[entry.id,entry.status]))} onClose={()=>setEditing(null)}/>}
      {/* Working on: what is on your plate, as cards. Only there when something is; Edit takes things off. */}
      {workingRows.length>0&&<section id="working-on" className="working" aria-labelledby="working-title">
        <div className="section-head">{shelfHeading(statusLabel("working"),workingRows.length,"working-title")}<span className="section-head__actions">{!upcoming.length&&addDeadline}{sectionLink("/flute-studio/music?list=working",zh?"在曲库中查看":"See in Library")}</span></div>
        <ul className="working__grid">{workingRows.map(({item})=>workingCard(item))}</ul>
      </section>}
      {/* The lists you look things up in, as three stacks in one row (like Dock stacks): the top card shows, the
          title opens the full list, and tapping the stack fans its cards out below. */}
      {stackLists.some(list=>list.items.length)&&<>
        <div className="list-stacks">{stackLists.filter(list=>list.items.length).map(list=>{
          const open=openStack===list.key,top=list.items[0];
          return <section className={open?"list-stack is-open":"list-stack"} key={list.key} aria-label={list.label}>
            <h2 className="list-stack__title">{list.href?<Link href={list.href}>{list.label}</Link>:list.label}<small>{list.items.length}</small></h2>
            <button type="button" className={list.items.length>1?"list-stack__pile has-more":"list-stack__pile"} aria-expanded={open} aria-controls={open?"list-stack-open":undefined}
              aria-label={open?(zh?`收起${list.label}`:`Close ${list.label}`):(zh?`展开${list.label}`:`Open ${list.label}`)} onClick={()=>toggleStack(list.key)}>
              <span className="list-stack__card" data-tone={toneFor(top.id)} style={open?undefined:{viewTransitionName:cardName(list.key,top.id)}}><b>{top.title}</b><small>{composerName(top.composer,zh)}</small></span>
            </button>
          </section>;
        })}</div>
        {openStackList&&<ul className="working__grid list-stack__open" id="list-stack-open">{openStackList.items.map(item=><ItemCard as="li" key={item.id} className="working-card" data-tone={toneFor(item.id)} style={{viewTransitionName:cardName(openStackList.key,item.id)}}>
          {item.viewerPath?<Link className="item-card__body" href={item.viewerPath}><b>{item.title}</b><small>{composerName(item.composer,zh)}</small></Link>:<span className="item-card__body is-disabled"><b>{item.title}</b><small>{composerName(item.composer,zh)}</small></span>}
        </ItemCard>)}</ul>}
      </>}
      {restoring&&<p className="practice-card__empty">{zh?"正在恢复曲目…":"Restoring your music…"}</p>}
      {/* Tricky bits stay open (they are practice); the lists fold, each only there when it has something in it. */}
      {/* Tricky bits: the hard passages you are working on, one list across your pieces, done ones folded away. */}
      <PassagesList bits={trickyBits} toneOf={bit=>toneFor(bit.pieceId)} titleOf={passageTitle} zh={zh} labels={{bars:t.trickyBits.bars}}
        heading={shelfHeading(t.trickyBits.title,activeTricky.length)} firstRow={rows=>firstRow("tricky",rows)}
        actions={<>{moreToggle("tricky",activeTricky.length)}{activeTricky.length>0&&sectionLink("/flute-studio/tricky-bits",zh?"一段段练":"Practise them in turn")}</>}/>

      <h2 className="home-preview__group" id="insights">{zh?"练习数据":"Practice insights"}</h2>
      {/* The month, coloured by minutes practised; pick a day to see what you played. This replaces the long history list. */}
      <section className="studio-month" aria-label={zh?"练习日历":"Practice calendar"}>
        <PracticeCalendar sessions={sessions} selected={shownDay} onSelect={setDay} legend>
          {/* The running totals belong with the month they summarise. */}
          <ul className="stats-row">
            {stats.map(stat=><li key={stat.label}>
              <b>{stat.value}<span>{stat.unit}</span></b>
              <small>{stat.label}</small>
            </li>)}
          </ul>
        </PracticeCalendar>
        <section className="practice-card studio-day" aria-labelledby="day-title">
          <div className="practice-card__heading">
            <h2 id="day-title">{shownDay?new Date(shownDay).toLocaleDateString(zh?"zh-CN":"en-US",{weekday:"long",month:"long",day:"numeric"}):""}</h2>
            {daySessions.length>0&&<span className="studio-day__total">{t.practicePage.minutesTotal(dayMinutes)}</span>}
          </div>
          {removed&&<p className="studio-day__undo">{zh?`已删除“${removed.title}”。`:`Deleted “${removed.title}”.`} <button type="button" onClick={()=>{restoreSession(removed);setRemoved(null);
            // The Undo button goes away with its line: focus moves to the session that came back (Nov 26).
            const label=zh?`删除 ${removed.title}`:`Delete ${removed.title}`;window.setTimeout(()=>[...document.querySelectorAll<HTMLElement>(".studio-day__delete")].find(button=>button.getAttribute("aria-label")===label)?.focus(),0)}}>{zh?"撤销":"Undo"}</button></p>}
          {daySessions.length
            ?<ul className="studio-day__list">{daySessions.map(session=><li key={session.id}>
              {/* Read like a log: when it started, what it was, how long. The kind only when it says something ("Focus" was every clock session). */}
              <span className="studio-day__when">{new Date(session.startedAt).toLocaleTimeString(zh?"zh-CN":"en-US",{hour:"numeric",minute:"2-digit"}).toLowerCase()}</span>
              <span className="history-day__title">{session.title}{session.itemType==="focus"?null:<span className="studio-day__kind"> · {itemTypeLabels[session.itemType]}</span>}</span>
              {/* Note and delete sit right after the title as quiet icons that show on hover (always on touch); the length is pushed to the far right. */}
              <span className="studio-day__actions">
              <button type="button" className="studio-day__delete studio-day__add-note has-tip" data-tip={session.reflection?.trim()?(zh?"改笔记":"Edit note"):(zh?"写笔记":"Add a note")} aria-label={zh?`${session.title} 的笔记`:`Note for ${session.title}`}
                onClick={()=>setNoteFor({id:session.id,text:session.reflection??""})}><PracticeIcon name="markup"/></button>
              {/* Logged by mistake? Take it out; Undo brings it back. */}
              <button type="button" className="studio-day__delete has-tip" data-tip={zh?"删除":"Delete"} aria-label={zh?`删除 ${session.title}`:`Delete ${session.title}`}
                onClick={event=>removeKeepingFocus(".studio-day__delete:not(.studio-day__add-note)",event.currentTarget,()=>{setRemoved(session);deleteSession(session.id)})}><PracticeIcon name="delete"/></button>
              </span>
              <span className="studio-day__length">{logLength(session.durationSeconds,zh)}</span>
              {/* A note for this practice: "Note" opens a field under the row; a written note is tapped to change it. Saved when the field closes. */}
              {noteFor?.id===session.id
                ?<textarea className="studio-day__note-field" ref={field=>{/* Opened by a tap on + Note: start typing straight away. */if(field&&document.activeElement!==field)field.focus()}} rows={2} value={noteFor.text} aria-label={zh?`${session.title} 的笔记`:`Note for ${session.title}`}
                  placeholder={zh?"哪里顺了，哪里还要练？":"What went well, what needs work?"}
                  onChange={event=>setNoteFor({id:session.id,text:event.target.value})}
                  onBlur={()=>{setSessionNote(session.id,noteFor.text);setNoteFor(null)}}
                  onKeyDown={event=>{
                    // Enter or Escape closes the box and saves it (Escape used to drop what was typed), then focus goes back
                    // to this session's Note button instead of the top of the page (Nov 26).
                    if(event.key!=="Escape"&&(event.key!=="Enter"||event.shiftKey))return;
                    const row=event.currentTarget.closest("li");
                    // Saved and closed here rather than by blur(), which a window without focus never fires.
                    event.preventDefault();setSessionNote(session.id,noteFor.text);setNoteFor(null);
                    window.setTimeout(()=>row?.querySelector<HTMLElement>(".studio-day__add-note")?.focus(),0);
                  }}/>
                :session.reflection?.trim()
                  ?<button type="button" className="history-day__note studio-day__note" onClick={()=>setNoteFor({id:session.id,text:session.reflection??""})}>{session.reflection.trim()}</button>
                  :null}
            </li>)}</ul>
            :!dayReps.length&&<p className="practice-card__empty">{zh?"这天没有练习记录。":"No practice logged this day."}</p>}
          {dayReps.length>0&&<div className="studio-day__reps">
            <h3>{zh?"重复次数":"Repetitions"}</h3>
            <ul>{dayReps.map(row=><li key={row.key}><span className="history-day__title">{row.title}</span><span className="history-day__meta">{atTempos(row.reps)}</span><b>{row.total}</b></li>)}</ul>
          </div>}
        </section>
      </section>
      {/* Like a year-in-music list: what you have repeated most, all days added up. Only once there is something to show. */}
      {(timeByKind.length>0||allTallies.length>0||allFaster.length>0)&&<div className="insight-cards">
      {timeByKind.length>0&&<section className="practice-card time-split" aria-labelledby="time-split-title">
        <h2 id="time-split-title">{zh?"时间都花在哪":"Where your time goes"}</h2>
        <div className="time-split__bar" role="img" aria-label={timeByKind.map(kind=>`${zh?kind.zh:kind.en} ${Math.round(kind.seconds/totalSeconds*100)}%`).join(", ")}>
          {timeByKind.map(kind=><i key={kind.key} data-tone={kind.tone} style={{flexGrow:kind.seconds}}/>)}
        </div>
        <ul className="time-split__legend">{timeByKind.map(kind=><li key={kind.key}><i data-tone={kind.tone} aria-hidden="true"/>{zh?kind.zh:kind.en}<b>{Math.round(kind.seconds/totalSeconds*100)}%</b></li>)}</ul>
        <p className="time-split__stats">{[zh?`平均每次 ${averageMinutes} 分钟`:`Average session ${averageMinutes} min`,zh?`最长 ${longestMinutes} 分钟`:`Longest ${longestMinutes} min`,zh?`共 ${hoursText}`:`${hoursText} in all`].join(" · ")}</p>
      </section>}
      {mostPractised.length>0&&<section className="practice-card most-practised" aria-labelledby="most-practised-title">
        <div className="section-head"><h2 id="most-practised-title">{zh?"练得最多":"Most practised"}</h2>{moreToggle("tallies",allTallies.length)}</div>
        <ol>{mostPractised.map((row,i)=><li key={row.key}><span className="most-practised__rank">{i+1}</span><span className="most-practised__title">{tallyTitle(row)}</span><b>{row.total}<small>{zh?" 次":row.total===1?" time":" times"}</small></b></li>)}</ol>
      </section>}
      {/* Tempos recorded by themselves (reps counted, or playing along) that have climbed over at least a week. */}
      {faster.length>0&&<section className="practice-card getting-faster" aria-labelledby="getting-faster-title">
        <div className="section-head"><h2 id="getting-faster-title">{zh?"越练越快":"Getting faster"}</h2>{moreToggle("faster",allFaster.length)}</div>
        <ol>{faster.map(row=><li key={row.key}>
          <span className="getting-faster__title">{row.title}<small>{zh?`${shortDay(row.since,zh)} 起`:`since ${shortDay(row.since,zh)}`}</small></span>
          <TempoTrend points={row.points} zh={zh} small/>
          <b>{row.from}<span aria-hidden="true"> → </span><span className="sr-only">{zh?" 到 ":" to "}</span>{row.to}</b>
        </li>)}</ol>
      </section>}
      </div>}
      <PitchTendencies zh={zh}/>
    </div>
  </main>;
}
