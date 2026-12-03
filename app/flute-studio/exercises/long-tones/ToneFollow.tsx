'use client';
import {useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {Rider} from '../../breathing/BreathStage';
import {DynamicLetters} from './DynamicGlyphs';
import {currentDynamicsDraw,dynamicsOn,lanePartsFor,subscribeDynamicsDraw,valueBeats,type ToneBlock,type TonePattern} from './long-tone-score';
import type {ToneAttempt} from '../../lib/toneSession';

/**
 * Follow lane for the Long tones close-up (Dec 3). Each group is one breath: a short "breathe in" rise, then a ribbon
 * as long as the notes and as thick as the dynamic shape says (thin at pp, full at ff, swelling through a hairpin).
 * The lane scrolls toward a still rider, like Breathing Lab, so the next swell or the next breath is in sight before it
 * comes. With the mic on it follows what you play: the rider moves while a note sounds and your own loudness is drawn
 * over the ribbon, so a crescendo that came too early shows. Play along moves it on its own at the reader's tempo,
 * for practising without the mic; it turns the score to each group as it arrives.
 */
const BREATH=2; // beats to breathe in before each group
const LEVEL:Record<string,number>={pp:.14,p:.3,mp:.42,mf:.55,f:.75,ff:1};
const NEUTRAL=.5;

type Note={id:number;start:number;beats:number;pitch:string};
type Group={g:number;breath:number;start:number;end:number;notes:Note[];parts:readonly string[]};

/** Thickness 0 to 1 at u (0 to 1 through the group) for marks like pp < ff > pp: the letters spread evenly, eased between. */
function levelAt(parts:readonly string[],u:number){
  const marks=parts.filter(p=>p!=='<'&&p!=='>').map(p=>LEVEL[p]??NEUTRAL);
  if(!marks.length)return NEUTRAL;
  if(marks.length===1)return marks[0];
  const at=Math.max(0,Math.min(1,u))*(marks.length-1),i=Math.min(marks.length-2,Math.floor(at)),t=at-i,e=(1-Math.cos(Math.PI*t))/2;
  return marks[i]+(marks[i+1]-marks[i])*e;
}
/** Loudness 0 to 1 from a frame's level, the same scale as the pitch graph (about -50 dB to -10 dB). */
const loudness=(rms:number)=>Math.max(0,Math.min(1,(20*Math.log10(Math.max(rms,1e-6))+50)/40));

function useWidth<T extends Element>(){
  const ref=useRef<T>(null);const [width,setWidth]=useState(0);
  useLayoutEffect(()=>{const el=ref.current;if(!el)return;setWidth(Math.round(el.getBoundingClientRect().width));const o=new ResizeObserver(([e])=>setWidth(Math.round(e.contentRect.width)));o.observe(el);return()=>o.disconnect()},[]);
  return [ref,width] as const;
}

export function ToneFollow({groups,targets,group,cursor,live,attempts,pattern,bpm,zh,onGroup}:{
  groups:ToneBlock[];targets:{id:number;group:number;pitch:string}[];group:number;cursor:number;live:ToneAttempt|null;attempts:ToneAttempt[];
  pattern:TonePattern;bpm:number;zh:boolean;onGroup:(g:number)=>void;
}){
  const draw=useSyncExternalStore(subscribeDynamicsDraw,currentDynamicsDraw,()=>0);
  // The whole exercise as one timeline in beats.
  const timeline=useMemo(()=>{
    const out:Group[]=[];let at=0,id=0;
    for(let g=0;g<groups.length;g++){
      const breath=at;at+=BREATH;const start=at,notes:Note[]=[];
      for(const n of groups[g].notes){notes.push({id,start:at,beats:valueBeats(n.value),pitch:targets[id]?.pitch??''});at+=valueBeats(n.value);id++}
      out.push({g,breath,start,end:at,notes,parts:dynamicsOn(pattern.dynamics)?lanePartsFor(pattern.dynamics,g,draw):[]});
    }
    return out;
  },[groups,targets,pattern.dynamics,draw]);
  const noteById=useMemo(()=>new Map(timeline.flatMap(g=>g.notes.map(n=>[n.id,n] as const))),[timeline]);

  // Play along: a clock at the reader's tempo from this group's breath.
  const [along,setAlong]=useState<{from:number;at:number}|null>(null),[clock,setClock]=useState(0);
  const endBeat=useMemo(()=>{let total=0;for(const block of groups){total+=BREATH;for(const n of block.notes)total+=valueBeats(n.value)}return total},[groups]);
  useEffect(()=>{
    if(!along)return;let frame=0;
    // Stops by itself at the end of the exercise.
    const tick=()=>{const t=performance.now();if(along.from+(t-along.at)/1000*bpm/60>=endBeat){setAlong(null);return}setClock(t);frame=requestAnimationFrame(tick)};
    frame=requestAnimationFrame(tick);
    return()=>cancelAnimationFrame(frame);
  },[along,bpm,endBeat]);
  // Live sound needs a clock too, so the rider glides between pitch frames.
  const [now,setNow]=useState(0);
  useEffect(()=>{
    if(!live)return;let frame=0;
    const tick=()=>{setNow(performance.now());frame=requestAnimationFrame(tick)};tick();
    return()=>cancelAnimationFrame(frame);
  },[live]);

  const last=timeline.at(-1)?.end??0;
  let pos:number;
  if(along)pos=Math.min(last,along.from+(clock-along.at)/1000*bpm/60);
  else if(live){
    const note=noteById.get(live.target.id),started=live.frames[0]?.at??live.startedAt,elapsed=Math.max(0,((now||live.frames.at(-1)?.at||started)-started)/1000*bpm/60);
    pos=note?note.start+Math.min(note.beats,elapsed):0;
  }else pos=noteById.get(cursor)?.start??timeline[group]?.start??0;
  const playing=!!along||!!live;

  // Play along turns the score to the group it has reached, and stops at the end.
  const reached=timeline.findIndex(g=>pos>=g.breath&&pos<(timeline[g.g+1]?.breath??Infinity));
  useEffect(()=>{if(along&&reached>=0&&reached!==group)onGroup(reached)},[along,reached,group,onGroup]);
  useEffect(()=>{if(!along)return;const stop=()=>{if(document.hidden)setAlong(null)};document.addEventListener('visibilitychange',stop);return()=>document.removeEventListener('visibilitychange',stop)},[along]);

  const [ref,width]=useWidth<HTMLDivElement>();
  const height=146,mid=72,maxHalf=30;
  const current=timeline[group];
  const span=current?(current.end-current.breath)+BREATH:8;
  const pxPerBeat=Math.max(14,Math.min(90,(width*.68)/span)),nowX=Math.round(width*.3);
  const x=(b:number)=>nowX+(b-pos)*pxPerBeat;
  const from=pos-nowX/pxPerBeat,to=pos+(width-nowX)/pxPerBeat;
  const visible=timeline.filter(g=>g.end>=from-1&&g.breath<=to+1);

  // Ribbon outline for one group, split at the rider: lit behind, pale ahead.
  const ribbon=(g:Group,a:number,b:number)=>{
    const lo=Math.max(a,g.start),hi=Math.min(b,g.end);if(hi<=lo)return '';
    const steps=Math.max(2,Math.ceil((hi-lo)*pxPerBeat/4)),top:string[]=[],bottom:string[]=[];
    for(let i=0;i<=steps;i++){const t=lo+(hi-lo)*i/steps,half=4+levelAt(g.parts,(t-g.start)/(g.end-g.start))*maxHalf;top.push(`${x(t).toFixed(1)} ${(mid-half).toFixed(1)}`);bottom.unshift(`${x(t).toFixed(1)} ${(mid+half).toFixed(1)}`)}
    return `M${top.join('L')}L${bottom.join('L')}Z`;
  };
  // Your loudness for notes already played, as a line on each side of the middle.
  const played=[...attempts,...(live?[live]:[])].filter(a=>noteById.has(a.target.id));
  const yours=played.map(a=>{
    const note=noteById.get(a.target.id)!,first=a.frames[0]?.at??a.startedAt;
    const pts=a.frames.filter(f=>f.rms>0).map(f=>({b:note.start+Math.min(note.beats,(f.at-first)/1000*bpm/60),l:loudness(f.rms)}));
    if(pts.length<2)return null;
    const up=pts.map(p=>`${x(p.b).toFixed(1)} ${(mid-4-p.l*maxHalf).toFixed(1)}`),down=pts.map(p=>`${x(p.b).toFixed(1)} ${(mid+4+p.l*maxHalf).toFixed(1)}`);
    return {id:a.id,d:`M${up.join('L')}M${down.join('L')}`};
  }).filter(Boolean) as {id:number;d:string}[];

  // What the rider is doing, in words.
  const inBreath=current&&!live&&along&&pos<(timeline[reached]?.start??0);
  const here=timeline[reached>=0?reached:group];
  const sounding=here?.notes.find(n=>pos>=n.start&&pos<n.start+n.beats);
  const beat=sounding?Math.min(sounding.beats,Math.floor(pos-sounding.start)+1):0;
  const word=inBreath?(zh?'吸气':'Breathe in'):sounding&&playing?sounding.pitch:(zh?'准备':'Ready');
  const riderY=(()=>{
    const g=timeline.find(t=>pos>=t.breath&&pos<=t.end);
    if(!g)return mid;
    if(pos<g.start){const u=(pos-g.breath)/BREATH;return mid+22-(1-Math.cos(Math.PI*u))/2*22}
    return mid-4-levelAt(g.parts,(pos-g.start)/(g.end-g.start))*maxHalf-2;
  })();

  return <section className="tone-follow" aria-label={zh?'跟随':'Follow'}>
    <div className="tone-follow__head">
      <p className="tone-follow__word" aria-live="polite">{word}{sounding&&playing&&<span>{beat} / {sounding.beats}</span>}</p>
      <button type="button" className="action-button action-button--compact tone-follow__play" aria-pressed={!!along}
        onClick={()=>{if(along){setAlong(null);return}const t=performance.now();setClock(t);setAlong({from:current?.breath??0,at:t})}}>{along?(zh?'停止':'Stop'):(zh?'跟着走':'Play along')}</button>
    </div>
    <div className="tone-follow__lane" ref={ref}>
      {width>0&&<svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
        <path d={`M0 ${mid}H${width}`} className="tone-follow__axis"/>
        {visible.map(g=><g key={g.g} className={g.g===group?'is-current':''}>
          {/* The breath before the group: a small rise, and the word. */}
          <path d={`M${x(g.breath).toFixed(1)} ${mid+22}C${x(g.breath+BREATH*.5).toFixed(1)} ${mid+22} ${x(g.breath+BREATH*.5).toFixed(1)} ${mid} ${x(g.start).toFixed(1)} ${mid}`} className="tone-follow__breath"/>
          {(BREATH*pxPerBeat>40)&&<text x={x(g.breath+BREATH/2)} y={mid+40} textAnchor="middle" className="tone-follow__label">{zh?'吸气':'breathe'}</text>}
          <path d={ribbon(g,g.start,pos)} className="tone-follow__done"/>
          <path d={ribbon(g,pos,g.end)} className="tone-follow__ahead"/>
          {g.notes.map(n=><g key={n.id}>
            {n.start>g.start&&<path d={`M${x(n.start).toFixed(1)} ${mid-maxHalf-6}V${mid+maxHalf+6}`} className="tone-follow__tick"/>}
            <text x={x(n.start)+6} y={mid-maxHalf-12} className="tone-follow__label">{n.pitch}</text>
          </g>)}
        </g>)}
        {yours.map(y=><path key={y.id} d={y.d} className="tone-follow__yours"/>)}
        <path d={`M${nowX} 8V${height-6}`} className="tone-follow__now"/>
        <Rider x={nowX} y={riderY} playing={playing}/>
      </svg>}
      {/* The dynamic letters under each group, in the score's own glyphs. */}
      {width>0&&visible.flatMap(g=>{
        const marks=g.parts.filter(p=>p!=='<'&&p!=='>'),wide=(g.end-g.start)*pxPerBeat;
        // Letters need room: smaller on a short ribbon, left out when it is too short to tell them apart.
        if(wide<34*marks.length)return [];
        const size=wide>=60*marks.length?22:wide>=44*marks.length?18:15;
        return marks.map((m,i)=>{const u=marks.length>1?i/(marks.length-1):0,left=x(g.start+u*(g.end-g.start));
          return left>-20&&left<width+20?<span key={`${g.g}-${i}`} className="tone-follow__dyn" style={{left,transform:`translateX(${marks.length>1&&i===marks.length-1?'-100%':i===0?'0':'-50%'})`}}><DynamicLetters text={m} size={size}/></span>:null});
      })}
    </div>
  </section>;
}
