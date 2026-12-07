'use client';
import {CloseButton} from "../../components/CloseButton";
import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, type ComponentProps, type ReactNode } from 'react';
import { ScoreViewer } from '../../components/ScoreViewer';
import { ReaderPopover } from '../../components/ReaderPopover';
import { ChevronIcon } from '../../components/HeaderIcons';
import { useToneSession } from '../../lib/useToneSession';
import type { ToneAttempt } from '../../lib/toneSession';
import { type ToneBlock, type TonePattern, dynamicsOn } from './long-tone-score';
import { appendPitchHistory, recordsFromAttempts, sessionReport, holdStats, readPitchHistory, PITCH_UPDATED, HOLD_GOAL_MS, type PitchReport } from '../../lib/pitchHistory';
import { ToneTrace, type ToneCompare } from './ToneTrace';
import { readAllTraces, saveTrace, removeTraces, traceFromAttempt, pickTrace, compareLine, wobbleOf, type CompareMode, type PitchTrace } from '../../lib/pitchTraces';
import { ToneMarks, PitchMic, DynamicsLane, DYNAMICS_LANE_GAP, HoldMeter, beatsOf } from './ToneMarks';
import { ToneNotation } from './ToneNotation';
import { ToneFollow } from './ToneFollow';
import { FluteDiagram } from '../../components/FluteDiagram';
import { fingeringsForMidi } from '../../../../content/fingerings/flute';
import { PracticeIcon, SpectrumDef } from '../../components/PracticeIcon';
import './tone-trace.css';

const SHOW_FOLLOW=false;

type Props=ComponentProps<typeof ScoreViewer>&{groups:ToneBlock[];pattern:TonePattern;zh:boolean;/** Shown in place of the music when the range leaves the exercise no groups at all (Nov 26: it used to be a blank page). */empty?:ReactNode};
export function TonePracticeReader({groups:providedGroups,pattern,zh,empty,...reader}:Props){
  // Exercise identity is keyed by the host. Layout/settings rerenders preserve the take.
  const [groups]=useState(providedGroups);
  const targets=useMemo(()=>{let id=0;return groups.flatMap((group,g)=>group.notes.map(n=>({id:id++,midi:n.midi,group:g,pitch:`${n.step}${n.alter===1?'♯':n.alter===-1?'♭':''}${n.octave}`})))},[groups]);
  const session=useToneSession(targets);
  // Held notes: the last of each group (every note, in Held notes). Only these count toward your usual hold.
  const heldIds=useMemo(()=>new Set(targets.filter((t,i)=>targets[i+1]?.group!==t.group).map(t=>t.id)),[targets]);
  // The reader's tempo, so a hold reads in beats at the tempo you practise at.
  const [bpm,setBpm]=useState(reader.config.defaultTempo??60);
  const [holds,setHolds]=useState<ReturnType<typeof holdStats>>({usualMs:null,bestMs:null,count:0});
  useEffect(()=>{
    const read=()=>setHolds(holdStats(readPitchHistory()));
    read();window.addEventListener(PITCH_UPDATED,read);
    return()=>window.removeEventListener(PITCH_UPDATED,read);
  },[]);
  // Pitch is a mode, like Mark up: one toolbar button opens its own row, and
  // everything it adds to the page (marks, playhead, note taps) exists only
  // while that row is open. Results survive closing it and reappear on reopen.
  const [enabled,setEnabled]=useState(false),[closeup,setCloseup]=useState(false),[details,setDetails]=useState(false),[repeat,setRepeat]=useState(false),[review,setReview]=useState<number|null>(null),[confirmClear,setConfirmClear]=useState(false),[report,setReport]=useState<(PitchReport&{usualMs?:number|null;bpm?:number})|null>(null);
  // Attempts already written to history, so closing twice never counts a note twice.
  const saved=useRef(new Set<number>());
  const running=session.status==='listening'||session.status==='starting';
  const current=targets[session.cursor];
  const selected=targets[review??session.cursor]??current;
  const group=selected?.group??0;
  const startEvent=targets.findIndex(t=>t.group===group);
  const all=session.live?[...session.attempts,session.live]:session.attempts;
  // The graph shows the current group as it was last played: replaying a note
  // replaces it (see ToneSession), so there is only ever one take to show.
  const take=all.filter(a=>a.target.group===group).sort((a,b)=>a.target.id-b.target.id);
  const highlighted=review===null?null:take.find(a=>a.target.id===review)?.id??null;
  // Compare with: each finished, reliable note is saved as a compact trace as soon as it ends (so a repeat already has
  // something to compare against), and an earlier one can be drawn behind today's. The choice is remembered.
  const [compareMode,setCompareMode]=useState<CompareMode>(()=>{try{const m=localStorage.getItem(COMPARE_KEY);return m==='off'||m==='best'?m:'last'}catch{return 'last'}});
  const [traces,setTraces]=useState<Record<string,PitchTrace[]>>(()=>typeof window==='undefined'?{}:readAllTraces());
  // This session's attempts that became traces: attempt id to its trace (null when the note was too short or patchy
  // to keep), so a note never compares with itself and Clear can take them back out.
  const ownTraces=useRef(new Map<number,PitchTrace|null>()),wobbles=useRef(new Map<number,number|null>());
  useEffect(()=>{
    let changed=false;
    for(const a of session.attempts){
      if(ownTraces.current.has(a.id))continue;
      const trace=traceFromAttempt(a);
      ownTraces.current.set(a.id,trace);
      if(trace){saveTrace(a.target.midi,trace);changed=true}
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the saved traces live in localStorage; this mirrors them
    if(changed)setTraces(readAllTraces());
  },[session.attempts]);
  const chooseCompare=(mode:CompareMode)=>{setCompareMode(mode);try{localStorage.setItem(COMPARE_KEY,mode)}catch{/* the choice just isn't remembered */}};
  /** Earlier traces only: anything saved after this note was played is not "last time" for it. */
  const earlierFor=(a:ToneAttempt)=>{
    const own=ownTraces.current.get(a.id),list=traces[a.target.midi]??[];
    return pickTrace(own?list.filter(t=>t.at<own.at):list,compareMode,own?.id);
  };
  const compare:ToneCompare|undefined=compareMode==='off'?undefined:{
    trace:earlierFor,
    line:a=>{
      const then=earlierFor(a);if(!then)return null;
      if(!wobbles.current.has(a.id))wobbles.current.set(a.id,wobbleOf(a));
      const now=wobbles.current.get(a.id);
      return now==null?null:compareLine(now,then,compareMode,zh);
    },
  };
  // Clearing cannot be undone, so it takes a second tap rather than a dialog.
  useEffect(()=>{if(!confirmClear)return;const timer=setTimeout(()=>setConfirmClear(false),3000);return()=>clearTimeout(timer)},[confirmClear]);
  const select=(event:number)=>{
    setEnabled(true);
    if(running){session.select(event);setReview(null)}
    else {session.select(event);setReview(event);if(!closeup&&all.some(a=>a.target.id===event))setDetails(true)}
  };
  const navigate=(direction:number)=>{
    const next=Math.max(0,Math.min(groups.length-1,group+direction));
    select(targets.findIndex(t=>t.group===next));
  };
  const toggleListening=()=>{
    setReview(null);
    if(running)session.pause();else void session.start();
  };
  const saveTake=()=>{
    const fresh=session.attempts.filter(a=>!saved.current.has(a.id));
    fresh.forEach(a=>saved.current.add(a.id));
    const records=recordsFromAttempts(fresh,reader.config.title,Date.now(),session.firstTry,id=>heldIds.has(id));
    appendPitchHistory(records);
    return records;
  };
  const closeMode=()=>{
    if(running)session.pause();
    // Closing is the natural end of a session: keep it, and say how it went.
    const records=saveTake();
    setReport(records.length?{...sessionReport(records),usualMs:holds.usualMs,bpm}:null);
    setEnabled(false);setCloseup(false);setDetails(false);setReview(null);setConfirmClear(false);
  };
  const saveRef=useRef(saveTake);
  useEffect(()=>{saveRef.current=saveTake});
  useEffect(()=>{const keep=()=>saveRef.current();window.addEventListener('pagehide',keep);return()=>window.removeEventListener('pagehide',keep)},[]);
  const clearTake=()=>{
    if(!confirmClear){setConfirmClear(true);return}
    // Clear throws this take away before it reaches your history.
    session.clear();saved.current.clear();setReview(null);setConfirmClear(false);
    removeTraces([...ownTraces.current.values()].flatMap(t=>t?[t.id]:[]));ownTraces.current.clear();wobbles.current.clear();setTraces(readAllTraces());
  };
  const startPitch=()=>{setEnabled(true);setReport(null);if(targets.length)void session.start()};
  /* Dec 7: no Pitch row under the toolbar any more. Pitch is one tile with a ▾, like Drone: the ▾ holds Close-up,
     Graph and Clear, and while Pitch is on the reading floats as one small white pill over the music. */
  const pitchToggle=<button className={`tool has-tip pitch-mode-trigger ${enabled?'on':''}`} aria-pressed={enabled} data-tip={zh?'检查每个音的音准':'Check the pitch of each note you play'} onClick={()=>{if(enabled)closeMode();else startPitch()}}><SpectrumDef id="pitch-spectrum" stops={COOL_STOPS}/><PracticeIcon name="tuner" gradient="pitch-spectrum"/><span className="pitch-mode-label">{zh?'音准':'Pitch'}</span></button>;
  /** Close-up and Graph: in the Pitch ▾ menu, and on phone (where the ▾ is hidden for room) in the floating pill. */
  const viewButtons=<>
    <button className="has-tip" aria-pressed={enabled&&closeup} data-tip={zh?'放大一组音，并在下方显示音准图':'Show one group large, with its pitch graph underneath'} onClick={()=>{if(!enabled)startPitch();if(!closeup)setDetails(true);setCloseup(!closeup)}}>{zh?'近看':'Close-up'}</button>
    <button className="has-tip" aria-pressed={enabled&&details} data-tip={zh?'显示这一组的音准随时间的变化':'Show how the pitch moved over time for this group'} onClick={()=>{if(!enabled)startPitch();setDetails(!details)}}>{zh?'图表':'Graph'}</button>
  </>;
  const pitchButton=<div className="transport-menu drone-group pitch-group">
    {pitchToggle}
    <ReaderPopover label={zh?'音准选项':'Pitch options'} className="drone-options pitch-options" panelClassName="pitch-menu" trigger={<ChevronIcon/>}>
      <div className="pitch-row pitch-menu__row" role="group" aria-label={zh?'音准工具':'Pitch tools'}>
        {/* Dec 7: no Mic button. Tapping Pitch already starts listening, so a second switch only confused things. */}
        {viewButtons}
        <button disabled={!all.length} className={`pitch-clear has-tip ${confirmClear?'is-confirming':''}`} data-tip={zh?'清除这次练习的所有结果':'Remove every result from this session'} onClick={clearTake}>{confirmClear?(zh?'再点一次清除':'Tap again to clear'):(zh?'清除':'Clear')}</button>
      </div>
    </ReaderPopover>
  </div>;
  const pitchRow=enabled&&<div className="pitch-float" role="status">
    <PitchMic part="readout" session={session} disabled={!targets.length} onToggle={toggleListening} zh={zh}/>
    <HoldMeter live={session.live} held={!!session.live&&heldIds.has(session.live.target.id)} usualMs={holds.usualMs} bestMs={holds.bestMs} bpm={bpm} zh={zh}/>
    <span className="pitch-float__views">{viewButtons}</span>
  </div>;
  // The chosen dynamic shape, drawn under every bar (and the badges moved below it).
  const laneGap=dynamicsOn(pattern.dynamics)?DYNAMICS_LANE_GAP:0;
  const groupLine=targets.filter(t=>t.group===group).map(t=>t.pitch).join(' → ');
  const graph=<div className="tone-graph">
    <header className="tone-graph-head">
      <strong>{zh?`第 ${group+1} 组`:`Group ${group+1}`}</strong><span>{groupLine}</span>
      <div className="tone-compare"><span id="tone-compare-label">{zh?'对比':'Compare with'}</span>
        <div className="view-switch" role="group" aria-labelledby="tone-compare-label">{COMPARE_MODES.map(m=><button key={m.id} type="button" aria-pressed={compareMode===m.id} onClick={()=>chooseCompare(m.id)}>{zh?m.zh:m.en}</button>)}</div>
      </div>
    </header>
    <ToneTrace attempts={take} selectedId={highlighted} onSelect={id=>{const a=take.find(x=>x.id===id);if(a)setReview(a.target.id)}} zh={zh} compare={compare}/>
  </div>;
  const shownNote=targets[review??session.cursor];
  const entry=shownNote?fingeringsForMidi(shownNote.midi):null;
  // Close-up takes over the music area only. The toolbar, the pitch row and the
  // metronome all stay where they are, so it reads as a view, not a new page.
  // Fingering follows the reader's own View setting instead of a second switch.
  const stage=enabled&&closeup?({fingering}:{fingering:boolean})=><section className="tone-closeup" aria-label={zh?'近看':'Close-up'}>
    <nav className="tone-group-nav" aria-label={zh?'练习组':'Practice groups'}>
      <button disabled={group===0} onClick={()=>navigate(-1)}>‹ {zh?'上一组':'Previous'}</button>
      <span className="tone-group-count">{group+1} / {groups.length}</span>
      <button disabled={group===groups.length-1} onClick={()=>navigate(1)}>{zh?'下一组':'Next'}</button>
      <button className="has-tip" aria-pressed={repeat} data-tip={zh?'演奏完这一组后回到开头':'Go back to the start of this group when you finish it'} onClick={()=>{setRepeat(!repeat);session.setRepeat(!repeat)}}>{zh?'重复这一组':'Repeat group'}</button>
    </nav>
    <div className="tone-closeup-music">
      {groups[group]&&<ToneNotation block={groups[group]} barOffset={group} pattern={pattern} active={session.cursor} cursorAfter={session.cursorAfter} startEvent={startEvent} attempts={session.attempts} onSelect={select} zh={zh} live={session.live} running={running} laneGap={laneGap}/>}
      {fingering&&entry&&<div className="tone-fingering"><b>{shownNote.pitch}</b><FluteDiagram pressed={entry.fingerings[0].keys}/></div>}
    </div>
    {/* Dec 7: the animated follow lane is hidden for now (her call); ToneFollow is kept. */}
    {SHOW_FOLLOW&&<ToneFollow groups={groups} targets={targets} group={group} cursor={session.cursor} live={session.live} attempts={session.attempts} pattern={pattern} bpm={bpm} zh={zh}
      onGroup={g=>select(targets.findIndex(t=>t.group===g))}/>}
    {details&&graph}
  </section>:undefined;
  const shownStage=!providedGroups.length&&empty?()=><section className="score-empty">{empty}</section>:stage;
  return <div className="tone-workspace">
    <ScoreViewer {...reader} onTempoChange={tempo=>{setBpm(tempo);reader.onTempoChange?.(tempo)}} extraSystemSpacing={reader.extraSystemSpacing??4} practiceActions={pitchButton} practiceRow={pitchRow} stage={shownStage}
      dock={enabled&&details&&!closeup?<div className="tone-dock">
          {groups[group]&&<div className="tone-dock-music"><ToneNotation block={groups[group]} barOffset={group} pattern={pattern} active={selected?.id??0} cursorAfter={review===null&&session.cursorAfter} startEvent={startEvent} attempts={session.attempts} onSelect={select} zh={zh} laneGap={laneGap}/></div>}
          {graph}<CloseButton className="tone-dock-close" label={zh?'关闭图表':'Close graph'} onClick={()=>setDetails(false)}/></div>
        :!enabled&&report?<PitchReportCard report={report} zh={zh} onDone={()=>setReport(null)}/>:undefined}
      onPracticeNote={enabled?select:undefined} practiceEvent={enabled&&!closeup?session.cursor:undefined}
      scoreMarks={enabled||laneGap?context=><>{laneGap>0&&<DynamicsLane root={context.root} version={context.version+context.magnify} shape={pattern.dynamics??'none'}/>}{enabled&&<ToneMarks {...context} active={session.cursor} cursorAfter={session.cursorAfter} live={session.live} attempts={session.attempts} running={running} onSelect={select} zh={zh} laneGap={laneGap}/>}</>:undefined}/>
  </div>;
}

const COMPARE_KEY='cookie:pitch-compare';
const COMPARE_MODES:{id:CompareMode;en:string;zh:string}[]=[{id:'off',en:'Off',zh:'关'},{id:'last',en:'Last time',zh:'上次'},{id:'best',en:'Steadiest',zh:'最稳的一次'}];

/** Cooler sweep than Tones' warm one: Pitch is the "listening" tool, Tones the "choosing" one. */
const COOL_STOPS=['#5fb3b3','#5b9bd5','#7c83db','#9a7fd1','#5fb3b3'];

/** Shown once, when Pitch closes: this session in four facts, and the way to the long view. */
function PitchReportCard({report,zh,onDone}:{report:PitchReport&{usualMs?:number|null;bpm?:number};zh:boolean;onDone:()=>void}){
  const secs=(ms:number)=>(ms/1000).toFixed(1);
  const worst=report.worst.map(r=>{
    const ending=r.drift<-10&&Math.abs(r.drift)>Math.abs(r.center);
    const cents=ending?r.drift:r.center;
    return `${r.pitch} ${ending?(zh?'尾':'end '):''}${cents<0?'↓':'↑'}${Math.abs(cents)}¢`;
  });
  return <section className="tone-dock tone-report" aria-label={zh?'本次练习报告':'Session report'}>
    <header className="tone-graph-head"><strong>{zh?'本次练习':'This session'}</strong><span>{zh?'已保存到你的练习记录':'Saved to your practice history'}</span></header>
    <ul className="tone-report-facts">
      <li><b>{report.notes}</b><span>{zh?'个音':report.notes===1?'note':'notes'}</span></li>
      <li className={report.needWork?'is-warn':''}><b>{report.needWork}</b><span>{zh?'需要练习':'need work'}</span></li>
      <li><b>{report.longNotes?`${report.endingDrops}/${report.longNotes}`:'—'}</b><span>{zh?'长音结尾下降':'long notes drop at the end'}</span></li>
      {/* In beats at the tempo you used, against your usual from before this session (Nov 25). */}
      <li><b>{report.bpm?`${beatsOf(report.medianHoldMs,report.bpm)}`:`${secs(report.medianHoldMs)}s`}</b><span>{report.bpm?(zh?'拍 · 平均保持':'beats typical hold'):(zh?'平均保持':'typical hold')}{report.bpm&&report.usualMs?(zh?`（通常 ${beatsOf(report.usualMs,report.bpm)}）`:` (usual ${beatsOf(report.usualMs,report.bpm)})`):''}</span></li>
    </ul>
    {worst.length>0&&<p className="tone-report-line">{zh?'先练：':'Start with: '}{worst.join(' · ')}</p>}
    {report.medianHoldMs<HOLD_GOAL_MS&&report.notes>=3&&<p className="tone-report-line">{zh?`试着把每个音保持到 ${HOLD_GOAL_MS/1000} 秒。`:`Try holding each note for ${HOLD_GOAL_MS/1000}s.`}</p>}
    <footer><Link href="/flute-studio/practice#pitch">{zh?'查看你的音准倾向':'See your pitch tendencies'}</Link><button onClick={onDone}>{zh?'完成':'Done'}</button></footer>
  </section>;
}
