'use client';
import {useLayoutEffect,useRef,useState} from 'react';
import './rider.css';
import {changes,fullnessAt,levels,roundBeats,segmentStarts,shapeAt,type Piece,type ShapeSettings} from './shape';

/**
 * Breathing Lab's followable stage (Dec 3). The breath is a landscape that scrolls toward a still rider: what you
 * have breathed is lit on the left, what is coming waits on the right, so you can see the next sip or the long
 * breath out arriving before it starts, like reading a bar ahead. Beside it a pair of lungs fills and empties with
 * the same numbers, with a faint dashed line at each level a sip or a pulse stops at.
 *
 * Colours follow the Breath line rule (COMPONENTS.md): in blue, hold sand, out pink, on the lilac stage, flat fills.
 * With reduced motion the landscape stays put and the rider walks along one round instead.
 */
const INK={in:'#6f9fb5',hold:'#b9a57a',out:'#bf7f84'} as const;
const colour=(piece:Piece)=>piece==='in'||piece==='sip'?INK.in:piece==='hold'?INK.hold:INK.out;
const shortWord=(piece:Piece,zh:boolean)=>zh?{in:'吸',sip:'小口',hold:'停',out:'呼',puff:'推'}[piece]:{in:'in',sip:'sip',hold:'hold',out:'out',puff:'push'}[piece];

const groupWord=(piece:Piece,count:number,zh:boolean)=>count<2?shortWord(piece,zh):zh?`${({2:'两',3:'三',4:'四',5:'五'} as Record<number,string>)[count]??count}次${piece==='sip'?'小口吸':'推气'}`:`${count} ${piece==='sip'?'sips':'pushes'}`;

function useSize<T extends Element>(){
  const ref=useRef<T>(null);const [size,setSize]=useState({width:0,height:0});
  useLayoutEffect(()=>{
    const element=ref.current;if(!element)return;
    // Measured once now as well: a page in the background may not deliver the observer's first callback.
    const box=element.getBoundingClientRect();setSize({width:Math.round(box.width),height:Math.round(box.height)});
    const observer=new ResizeObserver(([entry])=>{const {width,height}=entry.contentRect;setSize({width:Math.round(width),height:Math.round(height)})});
    observer.observe(element);return()=>observer.disconnect();
  },[]);
  return [ref,size] as const;
}

/** The rider: a round, sleepy little face that rides a line (Breathing Lab, and the Long tones follow lane). */
export function Rider({x,y,playing=false}:{x:number;y:number;playing?:boolean}){
  return <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`} className={`bl-rider${playing?' is-playing':''}`}>
    <circle r="15" className="bl-rider__face"/>
    <path d="M-7 -1.5q2.6 2.6 5.2 0M1.8 -1.5q2.6 2.6 5.2 0" className="bl-rider__eyes"/>
    <path d="M-2.6 4.2q2.6 2.2 5.2 0" className="bl-rider__eyes"/>
    <circle cx="-8.5" cy="4" r="2.4" className="bl-rider__cheek"/><circle cx="8.5" cy="4" r="2.4" className="bl-rider__cheek"/>
  </g>;
}

export function BreathLandscape({settings,beats,playing,reduced,zh}:{settings:ShapeSettings;beats:number;playing:boolean;reduced:boolean;zh:boolean}){
  const [ref,{width,height}]=useSize<HTMLDivElement>();
  if(!width||!height)return <div className="bl-land" ref={ref}/>;
  const top=40,bottom=height-22,y=(f:number)=>bottom-(bottom-top)*f;
  const round=Math.max(1,roundBeats(settings,0));
  let nowX:number,pxPerBeat:number,from:number;
  if(reduced){
    // Still: one round fills the width and the rider walks along it.
    pxPerBeat=(width-48)/round;const sample=shapeAt(beats,settings),start=sample.startedAt-sample.segments.slice(0,sample.index).reduce((a,b)=>a+b.beats,0);
    from=start-24/pxPerBeat;nowX=(beats-from)*pxPerBeat;
  }else{
    // About one round and a bit ahead of the rider, a third of the width behind it. Changing patterns show about three
    // rounds ahead (Dec 4, three since Dec 3), so the next, shorter or longer, breath is in view before it comes.
    nowX=Math.round(width*.32);pxPerBeat=(width-nowX)/(round*(changes(settings.pattern)?3.2:1.15));from=beats-nowX/pxPerBeat;
  }
  const to=from+width/pxPerBeat,step=Math.max(.04,3/pxPerBeat);
  const x=(b:number)=>(b-from)*pxPerBeat;
  // Sampled once: points, and which piece each point belongs to, so the line can change colour by piece.
  const starts=segmentStarts(Math.max(0,from-round),to+round,settings);
  const pieceAt=(b:number)=>{if(b<0)return null;let found:Piece|null=null;for(const s of starts){if(s.at<=b+1e-9)found=s.segment.piece;else break}return found};
  const points:{b:number;f:number}[]=[];
  for(let b=from;b<=to+step;b+=step)points.push({b,f:fullnessAt(b,settings)});
  const path=(list:{b:number;f:number}[])=>list.map((p,i)=>`${i?'L':'M'}${x(p.b).toFixed(1)} ${y(p.f).toFixed(1)}`).join('');
  // Runs of the same piece, split at the rider into lit (behind) and quiet (ahead).
  const runs:{piece:Piece|null;lit:boolean;list:{b:number;f:number}[]}[]=[];
  for(const p of points){
    const piece=pieceAt(p.b),lit=p.b<=beats;const last=runs.at(-1);
    if(last&&last.piece===piece&&last.lit===lit)last.list.push(p);
    else{const joint=last?.list.at(-1);runs.push({piece,lit,list:joint?[joint,p]:[p]})}
  }
  const area=`${path(points)}L${x(points.at(-1)!.b).toFixed(1)} ${height}L${x(points[0].b).toFixed(1)} ${height}Z`;
  const riderF=fullnessAt(beats,settings),riderY=y(riderF);
  // Changing patterns say each breath's count on the line ("in 7", "out 9"): the round-to-round change is the point.
  const counted=changes(settings.pattern);
  // One label per piece of the breath, three sips counted as one "3 sips", set over the middle of it.
  const groups:{at:number;end:number;piece:Piece;count:number;key:string}[]=[];
  for(const s of starts){
    const last=groups.at(-1),end=s.at+s.segment.beats;
    if(last&&last.piece===s.segment.piece&&(s.segment.piece==='sip'||s.segment.piece==='puff')&&Math.abs(last.end-s.at)<1e-6){last.end=end;last.count++}
    else groups.push({at:s.at,end,piece:s.segment.piece,count:1,key:`${s.round}-${s.index}`});
  }
  // Rising pieces label to the left of the line, falling ones to the right, flat ones above, so a word never sits on it.
  type Placed={at:number;end:number;piece:Piece;count:number;key:string;side:'end'|'start'|'middle';lx:number;ly:number;text:string};
  const labels=groups.filter(g=>(g.end-g.at)*pxPerBeat>=28).map(g=>{
    const mid=(g.at+g.end)/2,d=Math.min(.3,(g.end-g.at)/4),slope=fullnessAt(mid+d,settings)-fullnessAt(mid-d,settings);
    const side:'end'|'start'|'middle'=slope>.02?'end':slope<-.02?'start':'middle';
    return {...g,side,lx:x(mid)+(side==='end'?-10:side==='start'?10:0),ly:y(fullnessAt(mid,settings))-(side==='middle'?14:0)};
  }).filter(g=>g.lx>16&&g.lx<width-16&&Math.hypot(g.lx-nowX,g.ly-riderY)>30)
    // Words never sit on each other (Dec 3: "in 12" ran into "out 11"): a word that would overlap the one before is left out.
    .reduce<{list:Placed[];right:number}>((acc,g)=>{const text=groupWord(g.piece,g.count,zh)+(counted&&(g.piece==='in'||g.piece==='out')?` ${+(g.end-g.at).toFixed(1)}`:'');const w=text.length*7.2;const left=g.side==='end'?g.lx-w:g.side==='start'?g.lx:g.lx-w/2;if(left<acc.right+8)return acc;acc.list.push({...g,text});acc.right=left+w;return acc},{list:[],right:-Infinity}).list;
  return <div className="bl-land" ref={ref}>
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true">
      {/* A few flat clouds drift at a quarter of the line's speed, so the scene feels like travelling, not a chart. */}
      {[{at:.12,y:.16,s:1},{at:.55,y:.08,s:.75},{at:.86,y:.24,s:.9}].map((c,i)=>{
        const span=width+160,drift=reduced?0:(beats*pxPerBeat*.25)%span;
        const cx=((c.at*span-drift)%span+span)%span-80;
        return <g key={i} className="bl-cloud" transform={`translate(${cx.toFixed(1)} ${(c.y*height).toFixed(1)}) scale(${c.s})`}>
          <path d="M-34 10a12 12 0 0 1 4-22a17 17 0 0 1 31-6a13 13 0 0 1 23 8a11 11 0 0 1 10 20Z"/>
        </g>;
      })}
      <path d={area} className="bl-land__hill"/>
      {/* Faint levels behind the hill: empty, and full. */}
      <path d={`M0 ${y(1)}H${width}`} className="bl-land__full"/>
      {runs.map((run,i)=>run.piece===null
        ?<path key={i} d={path(run.list)} className="bl-land__rest"/>
        :<path key={i} d={path(run.list)} fill="none" stroke={colour(run.piece)} strokeWidth={run.lit?4.5:3} strokeLinecap="round" strokeLinejoin="round" opacity={run.lit?1:.42}/>)}
      {labels.map(g=><text key={g.key} x={g.lx} y={Math.max(16,g.ly)} textAnchor={g.side} dominantBaseline={g.side==="middle"?"auto":"middle"} className={`bl-land__label${g.end<=beats?' is-past':''}`}>{g.text}</text>)}
      <line x1={nowX} x2={nowX} y1={top-14} y2={height} className="bl-land__now"/>
      <Rider x={nowX} y={riderY} playing={playing}/>
    </svg>
  </div>;
}

/** Simple flat lungs that fill from the bottom. Dashed lines mark the levels a sip or a pulse stops at. */
export function BreathLungs({settings,fullness,piece,zh}:{settings:ShapeSettings;fullness:number;piece:Piece;zh:boolean}){
  const topY=58,bottomY=196,level=(f:number)=>bottomY-(bottomY-topY)*f;
  const marks=levels(settings);
  const fillY=level(Math.max(0,Math.min(1,fullness)));
  const tone=piece==='in'||piece==='sip'?'is-in':piece==='hold'?'is-hold':'is-out';
  const left='M93 62C88 50 74 48 64 56C44 72 30 104 27 140C24 170 30 192 48 198C66 203 86 196 93 182Z';
  const right='M127 62C132 50 146 48 156 56C176 72 190 104 193 140C196 170 190 192 172 198C154 203 134 196 127 182Z';
  return <svg className={`bl-lungs ${tone}`} viewBox="0 0 220 214" role="img" aria-label={zh?`肺部 ${Math.round(fullness*100)}%`:`Lungs ${Math.round(fullness*100)}% full`}>
    <defs><clipPath id="bl-lung-clip"><path d={left}/><path d={right}/></clipPath></defs>
    <path d={left} className="bl-lungs__shell"/><path d={right} className="bl-lungs__shell"/>
    <g clipPath="url(#bl-lung-clip)">
      <rect x="0" y={fillY} width="220" height={220-fillY} className="bl-lungs__air"/>
      {marks.map((m,i)=><path key={m} d={`M20 ${level(m)}H200`} className={`bl-lungs__mark${fullness>=m-.004?' is-reached':''}`} data-i={i}/>)}
    </g>
    <path d={left} className="bl-lungs__edge"/><path d={right} className="bl-lungs__edge"/>
    {/* Windpipe and the two branches. */}
    <path d="M110 10V70M110 70Q110 84 96 92M110 70Q110 84 124 92" className="bl-lungs__pipe"/>
    {settings.pattern==='sips'&&[...marks,1].map((m,i)=><text key={m} x="204" y={level(m)+4} className={`bl-lungs__num${fullness>=m-.004?' is-reached':''}`}>{i+1}</text>)}
  </svg>;
}
