"use client";
import {useEffect,useState,useSyncExternalStore,type CSSProperties} from 'react';
import {DynamicLetters,Hairpin} from './DynamicGlyphs';
import {dynamicsOn,lanePartsFor,subscribeDynamicsDraw,currentDynamicsDraw} from './long-tone-score';
import {MicBlocked} from '../../components/MicBlocked';
import type {ScoreMarksContext} from '../../components/ScoreViewer';
import {PracticeIcon} from '../../components/PracticeIcon';
import {toneFinding,type ToneAttempt} from '../../lib/toneSession';
import {centsFromMidi,median} from '../../lib/pitch';
import type {useToneSession} from '../../lib/useToneSession';

/** The Tone Lab's own pitch pieces, shared so the reader's Close-up shows exactly what the Long Tone studio shows. */

/** The Mic switch and the one-line readout beside it (live note, time and cents, or what to do next). */
export function PitchMic({session,disabled,onToggle,zh,part}:{session:ReturnType<typeof useToneSession>;disabled:boolean;onToggle:()=>void;zh:boolean;/** Dec 7: Long tones shows the switch in its Pitch menu and the readout in a floating pill; omit for both together. */part?:'button'|'readout'}){
  const running=session.status==='listening'||session.status==='starting';
  // One readout, in the row. Hints are italic so they read as the app talking,
  // not as something to press; live numbers are upright.
  const liveCents=session.live?Math.round(median(session.live.frames.slice(-6).map(f=>centsFromMidi(f.hz,session.live!.target.midi)))):0;
  const liveTone=Math.abs(liveCents)<=10?'green':Math.abs(liveCents)<=25?'amber':'red';
  const readout=session.error==='permission'?(zh?'请允许使用麦克风，然后点麦克风':'Allow the microphone, then tap Mic')
    :session.error==='silent'?(zh?'麦克风没有收到声音。检查浏览器的麦克风权限，或关掉再打开麦克风':'The microphone isn’t sending any sound. Check the browser’s mic permission, or turn Mic off and on')
    :session.error?(zh?'无法打开麦克风':'Couldn’t open the microphone')
    :session.status==='starting'?(zh?'正在打开麦克风…':'Opening microphone…')
    :running?(session.live?null:(zh?'从标记处开始吹，或点任意音符':'Play from the marker, or tap any note'))
    :session.attempts.length?(zh?`已暂停 · 已记录 ${session.attempts.length} 个音`:`Paused · ${session.attempts.length} ${session.attempts.length===1?'note':'notes'} recorded`)
    :(zh?'已暂停':'Paused');
  const showButton=part!=='readout',showReadout=part!=='button';
  return <>
    {/* A mic switch, like Metronome: lit while listening. Opening Pitch turns it on; this only pauses, for talking or noise between takes. */}
    {showButton&&<button className={`pitch-start has-tip ${running?'is-on':''}`} style={{'--level':Math.min(1,session.level*8)} as CSSProperties} aria-pressed={running} disabled={disabled} data-tip={running?(zh?'正在聆听 · 点一下暂停':'Listening · tap to pause'):(zh?'已暂停 · 点一下继续聆听':'Paused · tap to listen')} onClick={onToggle}><PracticeIcon name="mic"/>{zh?'麦克风':'Mic'}</button>}
    {showReadout&&(readout===null&&session.live
      ?<span className="pitch-readout is-live" aria-live="off"><b>{session.live.target.pitch}</b><span>{((session.live.frames.at(-1)!.at-session.live.startedAt)/1000).toFixed(1)}s</span><span className={`grade-${liveTone}`}>{liveCents>0?`↑ ${liveCents}¢`:liveCents<0?`↓ ${-liveCents}¢`:'0¢'}</span></span>
      :session.error==='permission'?<span className="pitch-readout"><MicBlocked zh={zh}/></span>
      :<span className={`pitch-readout ${session.error?'is-error':''}`} role="status">{readout}</span>)}
  </>;
}

/** The marks on the page: playhead, each note's result badge, and the running time. */
export function ToneMarks({root,version,magnify,active,cursorAfter,live,attempts,running,onSelect,zh,laneGap=0}:Pick<ScoreMarksContext,'root'|'version'|'magnify'>&{active:number;cursorAfter:boolean;live:ToneAttempt|null;attempts:ToneAttempt[];running:boolean;onSelect:(n:number)=>void;zh:boolean;/** Room left under the staff for the dynamics lane. */laneGap?:number}){
  const [positions,setPositions]=useState<{id:number;x:number;y:number;w:number;h:number;labelY:number}[]>([]);
  useEffect(()=>{
    if(!root)return;
    let frame=0;
    const measure=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{
      const box=root.getBoundingClientRect(),scale=root.offsetWidth?box.width/root.offsetWidth:1;
      setPositions([...root.querySelectorAll<SVGGElement>('.vf-stavenote[data-event]')].map(node=>{
        const b=(node.querySelector('.vf-notehead path')??node.querySelector('.vf-notehead')??node).getBoundingClientRect();
        const measure=(node.closest('.vf-measure')??node).getBoundingClientRect();
        return {id:Number(node.dataset.event),x:(b.left-box.left)/scale,y:(b.top-box.top)/scale,w:b.width/scale,h:b.height/scale,labelY:(measure.bottom-b.top-b.height/2)/scale+10+laneGap};
      }));
    })};
    measure();const observer=new ResizeObserver(measure);observer.observe(root);
    return()=>{cancelAnimationFrame(frame);observer.disconnect()};
  },[root,version,magnify,laneGap]);
  return <div className="tone-score-feedback">{positions.map(p=>{
    const attempt=attempts.filter(a=>a.target.id===p.id).at(-1);
    const finding=attempt?toneFinding(attempt,zh):null;
    const current=p.id===active;
    if(!current&&!finding)return null;
    return <div className="tone-note-anchor" key={p.id} style={{left:p.x+p.w/2,top:p.y+p.h/2}}>
      {finding&&<>
        <button className="tone-note-hit" aria-label={`${attempt!.target.pitch}: ${finding.text}`} title={finding.text} onClick={()=>onSelect(p.id)}/>
        <button className={`tone-pitch-badge grade-${finding.grade} kind-${finding.kind}`} style={{top:p.labelY}} aria-label={finding.text} title={finding.text} onClick={()=>onSelect(p.id)}>{finding.short}</button>
      </>}
      {current&&<><span className={`tone-playhead ${cursorAfter?'is-after':''}`} style={{left:cursorAfter?p.w/2+12:-p.w/2-10}}/>{(live||(!cursorAfter&&!running))&&<span className="tone-note-time" style={{top:finding?p.labelY+30:30+laneGap}}>{live?`${((live.frames.at(-1)!.at-live.startedAt)/1000).toFixed(1)}s`:(zh?'从这里开始':'Start here')}</span>}</>}

    </div>;
  })}</div>;
}


/**
 * The chosen dynamic shape (Customize > Dynamics, Nov 25) under every bar: each bar is one held note or one breath,
 * so the shape runs from its first note to the repeat sign. Drawn here rather than engraved because OSMD stacks every
 * mark of a single held note at its start. All bars on a line share one baseline (the lowest bar's bottom), so the
 * lane doesn't zigzag with low notes' ledger lines. A narrow bar keeps the first dynamic and the hairpins and drops
 * the rest, as engravers do.
 */
export function DynamicsLane({root,frame,version,shape,barOffset=0}:{root:HTMLElement|null;frame?:HTMLElement|null;version:number;/** A DYNAMIC_SHAPES id. */shape:string;/** The first drawn bar's number in the whole exercise (close-up shows one group). */barOffset?:number}){
  const [bars,setBars]=useState<{x:number;y:number;w:number}[]>([]);
  const draw=useSyncExternalStore(subscribeDynamicsDraw,currentDynamicsDraw,()=>0);
  const signature=dynamicsOn(shape)?shape:"";
  useEffect(()=>{
    if(!root||!signature)return;
    let raf=0;
    const measure=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(()=>{
      const origin=frame??root,box=origin.getBoundingClientRect(),scale=origin.offsetWidth?box.width/origin.offsetWidth:1;
      const found=[...root.querySelectorAll<SVGGElement>('.vf-measure')].flatMap(m=>{
        const head=m.querySelector('.vf-stavenote .vf-notehead');if(!head)return [];
        // The bar's box leaves out notes hanging below the staff (and the slur under them), so clear the lowest notehead too.
        const rect=m.getBoundingClientRect(),low=Math.max(rect.bottom,...[...m.querySelectorAll('.vf-stavenote .vf-notehead')].map(n=>n.getBoundingClientRect().bottom+12));
        // Dec 4: the marks start a little before the note (a whole note sits in the middle of its bar, and marks hung
        // from its notehead read as late), but never over the barline and its repeat dots.
        const noteLeft=head.getBoundingClientRect().left;
        return [{rect:{top:rect.top,bottom:low,right:rect.right},start:Math.max(rect.left+14,noteLeft-12),page:m.ownerSVGElement}];
      });
      // Bars on one line: same page, tops within a staff's height of each other. The page matters: side by side, a
      // line on page 1 and another on page 2 can sit 39px apart, and one took the other's baseline (Nov 25).
      const lines:{top:number;bottom:number;page:SVGSVGElement|null}[]=[];
      const lineOf=(f:typeof found[number])=>lines.find(l=>l.page===f.page&&Math.abs(l.top-f.rect.top)<40);
      for(const f of found){const line=lineOf(f);if(line)line.bottom=Math.max(line.bottom,f.rect.bottom);else lines.push({top:f.rect.top,bottom:f.rect.bottom,page:f.page})}
      setBars(found.map(f=>{
        const bottom=lineOf(f)!.bottom;
        return {x:(f.start-box.left)/scale-2,y:(bottom-box.top)/scale+2,w:Math.max(24,(f.rect.right-f.start)/scale-12)};
      }));
    })};
    // Also re-measured when the engraving is redrawn: the reader re-balances an exercise book's lines after the first
    // render without the page changing size, which left one line's marks where the old layout had them (Nov 25).
    measure();const observer=new ResizeObserver(measure);observer.observe(root);
    const redrawn=new MutationObserver(measure);redrawn.observe(root,{childList:true,subtree:true});
    return()=>{cancelAnimationFrame(raf);observer.disconnect();redrawn.disconnect()};
  },[root,frame,version,signature]);
  if(!signature)return null;
  // Engraved letters and hairpins (DynamicGlyphs, Dec 2): fixed sizes, so the close-up's bigger stage no longer
  // stretched the hairpins into crossed lines beside tiny Times letters.
  return <div className="tone-dynamics" aria-hidden="true">{bars.map((b,i)=>{
    const parts=lanePartsFor(shape,barOffset+i,draw);
    // Dec 4, later (her rule, as in printed music): a hairpin always has a dynamic at both ends, so the whole shape is
    // always drawn (pp < ff > pp), never "< ff >" or a bare hairpin. A narrow bar shrinks the letters (18 down to 12)
    // and the hairpins (down to 10px) instead; if it still doesn't fit, the marks run a little past the bar.
    const isPin=(p:string)=>p==="<"||p===">";
    const chars=parts.filter(p=>!isPin(p)).reduce((n,p)=>n+p.length,0),pins=parts.filter(isPin).length,gaps=3*Math.max(0,parts.length-1);
    const size=chars?Math.max(12,Math.min(18,Math.floor((b.w-pins*10-gaps)*18/(chars*13)))):18;
    const width=Math.max(b.w,chars*13*size/18+pins*10+gaps);
    return <div key={i} className="tone-dynamics__bar" style={{left:b.x,top:b.y,width}}>{parts.map((p,j)=>isPin(p)
      ?<Hairpin key={j} opening={p} className="tone-dynamics__wedge"/>
      :<DynamicLetters key={j} text={p} size={size} className="tone-dynamics__letters"/>)}</div>;
  })}</div>;
}

/** How far the dynamics lane pushes the pitch badges and timers down when a shape is on. */
export const DYNAMICS_LANE_GAP=22;

/** Milliseconds as beats at `bpm`, to the nearest half beat. */
export const beatsOf=(ms:number,bpm:number)=>Math.round(ms/1000*bpm/60*2)/2;

/**
 * How long you hold a note, in beats at the tempo you have set (Pitch row, Nov 25). While a held note sounds, a bar
 * fills toward your usual (grey tick) and your best (lilac tick); past your usual it turns green, past your best it
 * says so. Between notes it reads "Usual 8 beats · best 11". Held notes only: passing notes are short on purpose.
 */
export function HoldMeter({live,held,usualMs,bestMs,bpm,zh}:{live:ToneAttempt|null;held:boolean;usualMs:number|null;bestMs:number|null;bpm:number;zh:boolean}){
  const unit=(n:number)=>zh?`${n} 拍`:`${n} ${n===1?'beat':'beats'}`;
  if(live&&held){
    const ms=(live.frames.at(-1)?.at??live.startedAt)-live.startedAt;
    // The bar's full width: a little past your best, or 10 seconds before there is one.
    const full=Math.max(bestMs??0,(usualMs??0)*1.25,10000)*1.1;
    const past=usualMs!==null&&ms>=usualMs,record=bestMs!==null&&ms>bestMs&&(usualMs!==null);
    return <span className={`hold-meter is-live${past?' is-past':''}`} role="status" aria-live="off">
      <span className="hold-meter__track">
        <span className="hold-meter__fill" style={{width:`${Math.min(100,ms/full*100)}%`}}/>
        {usualMs!==null&&<span className="hold-meter__tick" style={{left:`${usualMs/full*100}%`}} title={zh?'你通常的长度':'Your usual'}/>}
        {bestMs!==null&&<span className="hold-meter__tick is-best" style={{left:`${Math.min(100,bestMs/full*100)}%`}} title={zh?'你的最长纪录':'Your best'}/>}
      </span>
      <b>{unit(beatsOf(ms,bpm))}</b>
      {record?<em>{zh?'新纪录！':'New best!'}</em>:usualMs!==null&&<span className="hold-meter__usual">{zh?`通常 ${beatsOf(usualMs,bpm)}`:`usual ${beatsOf(usualMs,bpm)}`}</span>}
    </span>;
  }
  if(usualMs===null&&bestMs===null)return null;
  return <span className="hold-meter" title={zh?`按 ♩ = ${bpm} 计算`:`Counted at ♩ = ${bpm}`}>
    {usualMs!==null&&<span>{zh?'通常':'Usual'} <b>{unit(beatsOf(usualMs,bpm))}</b></span>}
    {bestMs!==null&&<span>{zh?'最长':'best'} <b>{beatsOf(bestMs,bpm)}</b></span>}
  </span>;
}
