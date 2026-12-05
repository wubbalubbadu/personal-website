'use client';
import Link from 'next/link';
import {useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {usePrivateMusic,hasSavedCode} from '../../lib/privateMusic';
import {useSearchParams} from 'next/navigation';
import {ScaleTemposPanel} from '../../components/ScaleTemposPanel';
import {SCALE_TEMPO_KEY,scaleTrackingId,scaleTrackedTempo} from '../scales/scale-tracking';
import {scaleNotes} from '../scales/scale-score';
import '../scales/scale-book.css';
import {ScoreTempoMarks} from '../../components/ScoreTempoMarks';
import {ScoreViewer} from '../../components/ScoreViewer';
import {PracticeIcon} from '../../components/PracticeIcon';
import DetailHeader from '../../components/DetailHeader';
import {useLanguage} from '../../i18n/LanguageContext';
import {StatusButton} from '../../components/StatusButton';
import {recordOpened} from '../../lib/bookProgress';
import {ExerciseBook,useBookDoneText} from '../../components/ExerciseBook';
import {routine,routineXML,routineBlocks,routineSpan,type RoutineExercise} from './routine';
import '../exercises.css';
import '../../music/books/book.css';
import {usePracticeTempoMarks} from "../../lib/practiceTempoMarks";

const home='/flute-studio/music/cookie-scales';
/** The routine's id in the Music Library: Want to learn and Last opened belong to the whole book, like Reichert's. */
const bookId='cookie-scales';
const href=(id:string)=>`${home}?exercise=${id}`;
function RoutineReader({exercise,zh}:{exercise:RoutineExercise;zh:boolean}){
  const index=routine.indexOf(exercise),previous=routine[index-1],next=routine[index+1];
  useEffect(()=>{recordOpened(bookId,index+1)},[index]);
  const [showTempos,setShowTempos]=usePracticeTempoMarks();
  const [tempos,setTempos]=useState<Record<string,number>>(()=>{
    // Read apart (Nov 26): a damaged old routine key must not hide the tempos Scale Studio shares with this page.
    const shared:Record<string,number>={...(readTempoMap(SCALE_TEMPO_KEY)??{})},legacy=readTempoMap('cookie-routine-tempos')??{};
    for(const item of routine)for(const block of routineBlocks(item)){
      const oldId=`cookie-routine-${item.id}-${block.key.id}-${block.form}`;
      const id=scaleTrackingId(block,'full',routineSpan,item.groups);
      if(shared[id]===undefined&&Number.isFinite(legacy[oldId]))shared[id]=legacy[oldId];
    }
    return shared;
  });
  const changeTempo=(id:string,tempo:number)=>{setTempos(previous=>({...previous,[id]:tempo}));storeTempo(id,tempo)};
  const [activeBlock,setActiveBlock]=useState<string|null>(null);
  const blocks=useMemo(()=>routineBlocks(exercise),[exercise]);
  const starts=useMemo(()=>blocks.reduce<number[]>((out,block)=>[...out,out[out.length-1]+scaleNotes(block.key,'custom',block.type,block.form,'hold','lowest',routineSpan,exercise.groups).length],[0]),[blocks,exercise.groups]);
  const xml=useMemo(()=>routineXML(exercise),[exercise]);
  return <ScoreViewer key={exercise.id} unmetered onTempoChange={tempo=>{
    if(!activeBlock)return;
    if(tempos[activeBlock]!==tempo)changeTempo(activeBlock,tempo);
  }}
    settings={reader=><ScaleTemposPanel reader={reader} zh={zh} activeBlock={activeBlock} onActive={setActiveBlock}
      rows={blocks.map((block,index)=>{
        const id=scaleTrackingId(block,'full',routineSpan,exercise.groups);
        return {id,name:block.label,tempo:scaleTrackedTempo(block,'full',routineSpan,exercise.groups,tempos),eventStart:starts[index]};
      })}
      onTempo={(id,tempo)=>{
        setActiveBlock(id);
        changeTempo(id,tempo);
      }}
      tempoMarks={showTempos} onTempoMarks={setShowTempos}/>}
    extraSystemSpacing={showTempos?3:0}
    practiceTempo={{value:showTempos,onChange:setShowTempos}}
    scoreMarks={showTempos?context=><ScoreTempoMarks root={context.root} version={context.version} zh={zh}
      marks={blocks.map(block=>{
        const id=scaleTrackingId(block,'full',routineSpan,exercise.groups);
        return {id,label:block.label,tempo:scaleTrackedTempo(block,'full',routineSpan,exercise.groups,tempos),rep:{key:id,title:block.label,kind:'scale' as const}};
      })}
      soundingId={context.controls.metronome?activeBlock:null}
      onChange={(id,tempo)=>{
        setActiveBlock(id);
        changeTempo(id,tempo);
        context.controls.setTempo(tempo);
      }}
      onSound={(id,tempo)=>{
        const running=context.controls.metronome&&activeBlock===id;
        setActiveBlock(id);
        context.controls.setTempo(tempo);
        if(running||!context.controls.metronome)context.controls.toggleMetronome();
      }}
    />:undefined}
    config={{id:`cookie-routine-${exercise.id}`,hideListStatus:true,title:zh?exercise.zh:exercise.title,composer:'',asset:xml,defaultTempo:60,backHref:home,backLabel:zh?'Cookie 的音阶练习':'Cookie’s Scale Routine'}} headerActions={()=><span className="book-stepper">
    {previous?<Link className="book-stepper__arrow" href={href(previous.id)} aria-label={zh?'上一个练习':'Previous exercise'}><PracticeIcon name="previous"/></Link>:<span className="book-stepper__arrow is-off" aria-hidden="true"><PracticeIcon name="previous"/></span>}
    <span className="book-stepper__label">{index+1} / {routine.length}</span>
    {next?<Link className="book-stepper__arrow" href={href(next.id)} aria-label={zh?'下一个练习':'Next exercise'}><PracticeIcon name="next"/></Link>:<span className="book-stepper__arrow is-off" aria-hidden="true"><PracticeIcon name="next"/></span>}
  </span>}/>;
}
/** A saved {id: bpm} map, or null when the text cannot be read (so nothing is written over it). */
function readTempoMap(key:string):Record<string,number>|null{
  try{const value:unknown=JSON.parse(localStorage.getItem(key)||'{}');return value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,number>:{}}catch{return null}
}
/**
 * One tempo saved into the map Scale Studio shares (Nov 26). Read fresh and merged, never this page's copy written
 * whole: that copy could be stale (Scale Studio open in another tab) and wiped tempos saved there. Unreadable saved
 * text is left alone rather than replaced by this one tempo.
 */
function storeTempo(id:string,tempo:number){
  const saved=readTempoMap(SCALE_TEMPO_KEY);
  if(!saved)return;
  try{localStorage.setItem(SCALE_TEMPO_KEY,JSON.stringify({...saved,[id]:tempo}))}catch{/* Storage can be unavailable. */}
}

const noSubscribe=()=>()=>{};
/** Private (Dec 3): the routine opens only once the access code has unlocked private music, like an uploaded piece. */
export default function CookieScaleRoutine(){
  const privateMusic=usePrivateMusic(),{lang}=useLanguage(),zh=lang==='zh';
  // True on the server too, so a remembered code gets to unlock before anything shows.
  const unlocking=useSyncExternalStore(noSubscribe,hasSavedCode,()=>true);
  if(privateMusic.unlocked)return <RoutineBook/>;
  if(privateMusic.loading||unlocking&&!privateMusic.error)return <main/>;
  return <main style={{padding:'120px 24px',textAlign:'center'}}><h1>{zh?'乐谱不可用':'Score unavailable'}</h1><p>{zh?'私人乐谱需在设置中输入访问码。':'For private music, enter your access code in Settings.'}</p></main>;
}
function RoutineBook(){
  const params=useSearchParams(),{lang}=useLanguage(),zh=lang==='zh';
  const exercise=routine.find(e=>e.id===params.get('exercise'));
  const doneText=useBookDoneText(bookId,routine.length,zh);
  if(exercise)return <RoutineReader key={exercise.id} exercise={exercise} zh={zh}/>;
  // An exercise book like Reichert's (components/ExerciseBook.tsx): Nov 14, the practice books should all match.
  return <main className="exercise-hub"><div className="exercise-hub__content">
    <DetailHeader backHref="/flute-studio/music?tag=exercise" backLabel={zh?'音乐库':'Library'} title={zh?'Cookie 的音阶练习':'Cookie’s Scale Routine'}
      status={<StatusButton id={bookId} zh={zh}/>} meta={<>Cookie · {doneText}</>}/>
    <ExerciseBook bookId={bookId} label={zh?'练习目录':'Routine exercises'} zh={zh} items={routine.map((e,i)=>({number:i+1,href:href(e.id),title:zh?e.zh:e.title,
      detail:[zh?`第 ${i+1} 首`:`No. ${i+1}`,e.type==='chromatic'?(zh?`${e.forms.length} 种练法`:`${e.forms.length} patterns`):(zh?'所有调':'All keys')].join(' · ')}))}/>
  </div></main>;
}
