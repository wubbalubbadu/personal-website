"use client";
import {useCallback,useEffect,useRef,useState,type ReactNode} from 'react';
import {deriveScoreEvents} from './deriveScoreEvents';
import {measureStops,cursorAt,notesInOrder,type CursorBeat} from './playbackCursor';
import {usePracticeAudio,pitchFrequency} from '../PracticeAudio';
import {installGhostNoteFix} from '../lib/ghostNoteFix';
import {PracticeIcon} from './PracticeIcon';
import {useLanguage} from '../i18n/LanguageContext';
import {fermataAttackIndexes} from './practiceTechniques';
import {installReminderAccidentalFix,setReminderAccidentals,reminderAccidentalsOn} from '../lib/reminderAccidentalFix';
import {liftCollidingSlurs,reshapeSlurs} from './slurClearance';
import {decorateRow,withReminders,noDisplay,type PracticeDisplay} from './practiceDisplay';

export function PracticeNotation({xml,label,quarterBpm,playing,onPlay,onStop,loop=false,clicks=false,sempreStaccato=false,autoBeam=false,zoom=.8,hideTime=false,display,marks,onNote,wrap=false,controls,onDrawn}:{xml:string;label:string;quarterBpm:number;playing:boolean;onPlay:()=>void;onStop:()=>void;loop?:boolean;clicks?:boolean;sempreStaccato?:boolean;autoBeam?:boolean;zoom?:number;hideTime?:boolean;/** The reader's display options (note names, accidentals, rhythm). Left out, the row shows only the notes. */display?:PracticeDisplay;/** Marks drawn over the engraving (the Tone Lab's results). `version` changes whenever the notation is redrawn. */marks?:(context:{root:HTMLDivElement;version:number})=>ReactNode;/** A tap on a note, by its event index (set once display is on). */onNote?:(event:number)=>void;
  /** Flow onto as many lines as the width needs instead of one line you scroll sideways. */wrap?:boolean;
  /** More controls in the row with Listen (a tempo, a counter). */controls?:ReactNode;
  /** Called each time the music has finished drawing (the caller can wait to show itself). */onDrawn?:()=>void}){
  const zh=useLanguage().lang==='zh';
  const root=useRef<HTMLDivElement>(null),sequence=useRef<ReturnType<typeof deriveScoreEvents>|null>(null);
  const {getAudio}=usePracticeAudio();
  const [ready,setReady]=useState(false),[error,setError]=useState(''),[version,setVersion]=useState(0),[hostEl,setHostEl]=useState<HTMLDivElement|null>(null);
  const hostRef=useCallback((node:HTMLDivElement|null)=>{root.current=node;setHostEl(node)},[]);
  const cycle=useRef(0),stopRef=useRef(onStop),drawnRef=useRef(onDrawn);
  useEffect(()=>{drawnRef.current=onDrawn});
  // Keep the latest callback for the playback timers, written after render rather than during it.
  useEffect(()=>{stopRef.current=onStop});
  useEffect(()=>{
    let disposed=false,swapped=false,resize:ResizeObserver|undefined;
    const host=root.current!;
    // Draw into a hidden sibling and swap it in when done, so replacing an exercise (Shuffle) never flashes blank.
    const next=document.createElement('div');next.style.cssText='position:absolute;left:0;top:0;width:100%;visibility:hidden';host.style.position='relative';host.append(next);
    (async()=>{try{
      const {OpenSheetMusicDisplay,VexFlowConverter,AccidentalCalculator,MusicSheetCalculator}=await import('opensheetmusicdisplay');installGhostNoteFix(VexFlowConverter);installReminderAccidentalFix(AccidentalCalculator,MusicSheetCalculator);if(disposed)return;setError('');
      // Reminder accidentals are the reader's rule, written into the notation before it is engraved.
      const shown=display??noDisplay,reminded=shown.accidentals?withReminders(xml):null;
      // No "♩ = 120" on a practice row: the tempo lives in the tempo pill, and the mark crowded the first bar.
      const source=(reminded?.xml??xml).replace(/<direction\b(?:(?!<\/direction>)[\s\S])*?<metronome\b[\s\S]*?<\/direction>/g,'');
      const score=new OpenSheetMusicDisplay(next,{backend:'svg',autoResize:false,drawingParameters:'compacttight',drawTitle:false,drawComposer:false,drawPartNames:false});
      score.setOptions({pageFormat:'Endless',drawMeasureNumbers:true,newSystemFromXML:false,autoBeam});
      score.EngravingRules.MinNoteDistance=1.4;score.EngravingRules.RenderSingleHorizontalStaffline=!wrap;score.EngravingRules.RenderTimeSignatures=!hideTime;score.EngravingRules.SlurNoteHeadYOffset=.9;
      // Wrapped lines with marks under them (Rhythm's tap line) need room between the lines.
      // Plain wrapped exercises (the close-up's "Show every line", Nov 23) sit close: no big gap between lines.
      if(wrap&&marks)score.EngravingRules.MinSkyBottomDistBetweenSystems=10;
      else if(wrap){score.EngravingRules.MinSkyBottomDistBetweenSystems=2;score.EngravingRules.MinimumDistanceBetweenSystems=1.5}
      score.EngravingRules.RenderMultipleRestMeasures=false;score.EngravingRules.AutoGenerateMultipleRestMeasuresFromRestMeasures=false;
      await score.load(source);if(disposed)return;score.Zoom=zoom;
      // The reminder flag is shared with the reader's own engraver: borrow it for this draw only.
      const draw=()=>{const before=reminderAccidentalsOn();setReminderAccidentals(shown.accidentals);try{score.render()}finally{setReminderAccidentals(before)}
        // Dec 7: the reader's slur fixes too. Without them the close-up showed the engraver's raw slurs, many upside down.
        reshapeSlurs(next);liftCollidingSlurs(next);fitToStaves(next)};
      draw();
      const derived=deriveScoreEvents(score,sempreStaccato?1:undefined),held=new Set(fermataAttackIndexes(xml));let attack=-1;
      // A fermata holds its note: twice as long, and never less than two beats (a held sixteenth must still be a hold).
      sequence.current=held.size?{...derived,events:derived.events.map(e=>{if(!(e.p&&!e.tied&&e.d>0))return e;attack++;return held.has(attack)?{...e,d:Math.max(e.d*2,derived.unitsPerBeat*2)}:e})}:derived;
      if(display)decorateRow(next,source,derived,shown,reminded?.reminders??[]);
      if(disposed)return;
      // Replacing a drawing (Shuffle, a display toggle): the new music is fully drawn before it is shown, so swap in
      // one step. Fading (in from blank, or a cross-fade with both drawings overlapping) read as a glitch.
      next.style.cssText='';
      Array.from(host.children).forEach(c=>{if(c!==next)c.remove()});
      swapped=true;
      setReady(true);setVersion(v=>v+1);drawnRef.current?.();
      let width=host.clientWidth;
      let frame=0;resize=new ResizeObserver(()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>{if(!disposed&&host.clientWidth>0&&Math.abs(width-host.clientWidth)>2){width=host.clientWidth;draw();if(display)decorateRow(next,source,derived,shown,reminded?.reminders??[]);setVersion(v=>v+1)}})});resize.observe(host);
    }catch(e){if(!disposed)setError(zh?'这个练习画不出来。':e instanceof Error?e.message:'Could not draw this exercise.')}})();
    // A redraw (display toggle, Shuffle) keeps the music on screen until its replacement is drawn and swaps it out;
    // removing it here blanked the row for the whole redraw, the flicker. Only an unfinished drawing is dropped.
    return()=>{disposed=true;resize?.disconnect();if(!swapped)next.remove()};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `display` is a fresh object each render; its three fields are the real inputs.
  },[xml,sempreStaccato,autoBeam,zoom,hideTime,wrap,!!marks,display?.names,display?.accidentals,display?.rhythm]);
  useEffect(()=>{
    if(!playing||!ready||!sequence.current){return}
    const context=getAudio(),seq=sequence.current,seconds=60/quarterBpm/seq.unitsPerBeat;
    cycle.current=context.currentTime+.12;
    let cancelled=false;const timers=new Set<number>(),nodes:OscillatorNode[]=[];
    const later=(callback:()=>void,delay:number)=>{const timer=window.setTimeout(()=>{timers.delete(timer);callback()},delay);timers.add(timer)};
    const schedule=(nextStart?:number)=>{
      if(cancelled)return;
      const start=nextStart??context.currentTime+.12;let elapsed=0;cycle.current=start;
      seq.events.forEach((event,index)=>{
        const at=start+elapsed*seconds;
        if(event.p&&(!event.tied||index===0)){
          let units=event.d;for(let j=index+1;j<seq.events.length&&seq.events[j].tied;j++)units+=seq.events[j].d;
          const match=event.p.match(/^([A-G][♯♭]?)(\d)$/);
          if(match){const osc=context.createOscillator(),gain=context.createGain(),slur=event.articulation==='slur';
            const duration=Math.max(.04,units*seconds*(event.articulation==='staccato'?.48:slur?1.04:.9));
            const volume=Math.min(.16,.055*(event.level??1));osc.frequency.value=pitchFrequency(match[1],Number(match[2]));
            gain.gain.setValueAtTime(.0001,at);gain.gain.exponentialRampToValueAtTime(Math.max(.0002,volume),at+(slur?.012:.004));gain.gain.setValueAtTime(Math.max(.0002,volume*.85),at+Math.max(.015,duration-.025));gain.gain.exponentialRampToValueAtTime(.0001,at+duration+.015);
            osc.connect(gain).connect(context.destination);osc.start(at);osc.stop(at+duration+.02);nodes.push(osc);osc.onended=()=>{const i=nodes.indexOf(osc);if(i>=0)nodes.splice(i,1);gain.disconnect()};
          }
        }
        elapsed+=event.d;
      });
      const duration=elapsed*seconds;
      if(clicks)for(let beat=0;beat*60/quarterBpm<duration-.001;beat++){const at=start+beat*60/quarterBpm,osc=context.createOscillator(),gain=context.createGain();osc.frequency.value=1000;gain.gain.setValueAtTime(.05,at);gain.gain.exponentialRampToValueAtTime(.0001,at+.035);osc.connect(gain).connect(context.destination);osc.start(at);osc.stop(at+.04);nodes.push(osc);osc.onended=()=>{const i=nodes.indexOf(osc);if(i>=0)nodes.splice(i,1);gain.disconnect()}}
      if(duration>0)later(()=>{if(loop)schedule(start+duration);else stopRef.current()},Math.max(0,(start+duration-context.currentTime-(loop?.05:0))*1000));
    };
    schedule();return()=>{cancelled=true;timers.forEach(clearTimeout);nodes.forEach(n=>{try{n.stop()}catch{/* Already ended. */}})};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- getAudio is recreated every render (PracticeAudio.tsx); listing it would restart playback each render.
  },[playing,ready,quarterBpm,loop,clicks,xml]);
  // The position line glides between notes on the audio clock, like the main reader's cursor, instead of jumping on timers.
  useEffect(()=>{
    const host=root.current,seq=sequence.current;if(!playing||!ready||!host||!seq)return;
    // The reader's own playback cursor (playbackCursor.ts): same purple line, same glide from note to note, so
    // Listen looks the same here as in the score reader.
    const stops=measureStops(notesInOrder(host),host,1);if(!stops.some(Boolean))return;
    const line=document.createElement('div');line.className='playback-cursor';host.append(line);
    const seconds=60/quarterBpm/seq.unitsPerBeat,context=getAudio();
    // Beats on the audio clock for the cycle playing now (a loop starts a new cycle each time round).
    let beatsFor=-1,beats:CursorBeat[]=[],pointer={k:0},frame=0;
    const draw=()=>{
      if(cycle.current!==beatsFor){
        beatsFor=cycle.current;pointer={k:0};beats=[];let elapsed=0;
        seq.events.forEach((event,index)=>{if(event.d>0)beats.push({index,at:beatsFor+elapsed*seconds,end:beatsFor+(elapsed+event.d)*seconds});elapsed+=event.d});
      }
      const at=cursorAt(context.currentTime,beats,stops,pointer);
      if(!at)line.style.opacity='0';
      else{line.style.opacity='1';line.style.transform=`translate(${at.x}px,${at.top}px)`;line.style.height=`${at.height}px`}
      frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    return()=>{cancelAnimationFrame(frame);line.remove()};
  // getAudio is recreated every render but only reads the shared engine's refs, so this effect's copy is equivalent; loop changes restart playback, which re-runs this.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[playing,ready,quarterBpm,loop,xml]);
  // A tap on a note reports its event index (native listener: the notation is drawn outside React).
  useEffect(()=>{
    if(!hostEl||!onNote)return;
    const tap=(e:MouseEvent)=>{const node=(e.target as Element).closest<SVGGElement>('.vf-stavenote[data-event]');if(node)onNote(Number(node.dataset.event))};
    hostEl.addEventListener('click',tap);return()=>hostEl.removeEventListener('click',tap);
  },[hostEl,onNote]);
  return <div className="practice-notation"><div className="practice-notation__stage"><div className="practice-notation__music" ref={hostRef} data-pills={display&&display.names!=='off'?'on':undefined} data-marks={marks?'on':undefined} data-wrap={wrap?'':undefined} aria-label={zh?`${label}的乐谱`:`${label} notation`}/>{marks&&hostEl&&ready&&<div className="practice-notation__marks">{marks({root:hostEl,version})}</div>}</div>{error?<p role="alert">{error}</p>:!ready?<p role="status">Preparing notation…</p>:null}<button type="button" className="practice-listen" aria-label={zh?`${playing?'停止':'听'}${label}`:`${playing?'Stop':'Listen to'} ${label}`} disabled={!ready||!!error} onClick={playing?onStop:onPlay}><PracticeIcon name={playing?'pause':'play'}/>{playing?'Stop':'Listen'}</button>{controls}</div>;
}

/** OSMD draws on a canvas with blank margins of its own (wider on the right, and as wide as the row when wrapped),
 *  so centring the canvas left the music off-centre by a different amount in each mode. Trim the canvas to the
 *  staves, clef to final bar line, at the same scale; words that reach past them (Adagio) still show (overflow is
 *  visible). Every row then centres the same thing: the music. */
function fitToStaves(host:HTMLElement){
  const svg=host.querySelector('svg'),box=svg?.viewBox.baseVal;if(!svg||!box?.width)return;
  const staves=Array.from(svg.querySelectorAll<SVGGElement>('.vf-measure')).map(g=>g.getBBox());if(!staves.length)return;
  const ratio=Number(svg.getAttribute('width'))/box.width;if(!ratio)return;
  const left=Math.max(box.x,Math.min(...staves.map(b=>b.x))-2),right=Math.min(box.x+box.width,Math.max(...staves.map(b=>b.x+b.width))+2);
  svg.setAttribute('viewBox',`${left} ${box.y} ${right-left} ${box.height}`);svg.setAttribute('width',String((right-left)*ratio));svg.style.overflow='visible';
}
