'use client';
import {PracticeIcon} from "../components/PracticeIcon";
import {Stepper} from "../components/Stepper";
import {lazy,Suspense,useEffect,useRef,useState,useSyncExternalStore} from 'react';
import Sequence from './Sequence';
import {cueBank,cueBankZh,type Settings} from './timing';
import {pieceWord,changes,lengthInBeats,patternInfo,shapePatterns,roundSegments,segmentStarts,shapeAt,ROUNDS,type Piece,type ShapePattern,type ShapeSettings} from './shape';
import {BreathLandscape,BreathLungs} from './BreathStage';
import './breathing-lab.css';
import {useLanguage} from '../i18n/LanguageContext';
const BodyView=lazy(()=>import('./BodyView'));

/**
 * Breathing Lab (redone Dec 3 to be followable): the breath scrolls toward a rider so you can see the next piece
 * coming, the lungs fill beside it, and patterns can break a breath into pieces (three sips in, out in pulses).
 * Before Dec 3 the stage drew one breath with a dot walking along it; a copy of that version is in the scratchpad
 * (breathing-before-dec3) and in git.
 */
type Visual='line'|'flower'|'body'|'embouchure';
const visuals:[Visual,string,string][]=[['line','Line','呼吸线'],['flower','Flower','花朵'],['body','Body','身体'],['embouchure','Embouchure','口型']];

// Gentle cues: a soft tone where each piece begins (higher for in, lower for out, short for a sip or a push) and a
// quiet tick on the other beats.
const pieceTone:Record<Piece,[number,number]>={in:[659.25,.6],sip:[783.99,.28],hold:[554.37,.6],out:[440,.6],puff:[493.88,.24]};
function tone(ctx:AudioContext,at:number,frequency:number,gain:number,length:number,live:OscillatorNode[]){
 const o=ctx.createOscillator(),g=ctx.createGain();o.type='sine';o.frequency.value=frequency;
 g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(gain,at+.012);g.gain.exponentialRampToValueAtTime(.0001,at+length);
 o.connect(g).connect(ctx.destination);o.start(at);o.stop(at+length+.02);live.push(o);
 o.onended=()=>{o.disconnect();g.disconnect();const i=live.indexOf(o);if(i>=0)live.splice(i,1)};
}

const motionQuery='(prefers-reduced-motion: reduce)';
const subscribeMotion=(change:()=>void)=>{const m=matchMedia(motionQuery);m.addEventListener('change',change);return()=>m.removeEventListener('change',change)};
function useReducedMotion(){return useSyncExternalStore(subscribeMotion,()=>matchMedia(motionQuery).matches,()=>false)}

/**
 * A pattern as a small drawing for its card. Steady patterns draw one round. Changing patterns draw their eight rounds
 * as eight small columns, breath in (blue) stacked on breath out (pink), so the change itself is the picture
 * (Dec 3: the bells for rounds 1, 4 and 8 still looked alike): Shorter inhale's blue shrinks, Longer exhale's pink
 * grows, Changing ratio trades one for the other at the same height, Expand both grows taller.
 */
function PatternShape({settings}:{settings:ShapeSettings}){
 const w=64,h=22;
 if(changes(settings.pattern)){
  const rounds=Array.from({length:ROUNDS},(_,round)=>{const segs=roundSegments(settings,round);const of=(test:(p:Piece)=>boolean)=>segs.filter(x=>test(x.piece)).reduce((a,b)=>a+b.beats,0);return {in:of(p=>p==='in'||p==='sip'),out:of(p=>p==='out'||p==='puff')}});
  const tallest=Math.max(...rounds.map(r=>r.in+r.out)),col=w/ROUNDS,bar=col*.62;
  return <svg className="bl-pattern__shape bl-pattern__shape--rounds" viewBox={`-2 -2 ${w+4} ${h+4}`} aria-hidden="true">
   {rounds.map((r,i)=>{const x=i*col+(col-bar)/2,outH=r.out/tallest*h,inH=r.in/tallest*h;
    return <g key={i}><rect className="is-out" x={x} y={h-outH} width={bar} height={outH} rx=".8"/><rect className="is-in" x={x} y={h-outH-inH} width={bar} height={Math.max(0,inH-.8)} rx=".8"/></g>})}
  </svg>;
 }
 const segments=roundSegments(settings,0),total=segments.reduce((a,b)=>a+b.beats,0);
 let at=0,d=`M0 ${h}`;
 for(const seg of segments){
  const steps=8;
  for(let i=1;i<=steps;i++){const u=i/steps,m=seg.piece==='sip'?Math.min(1,u/.55):seg.piece==='puff'?Math.min(1,u/.4):u,e=(1-Math.cos(Math.PI*m))/2;
   d+=`L${((at+seg.beats*u)/total*w).toFixed(1)} ${(h-(seg.from+(seg.to-seg.from)*e)*(h-3)).toFixed(1)}`}
  at+=seg.beats;
 }
 return <svg className="bl-pattern__shape" viewBox={`-2 -2 ${w+4} ${h+4}`} aria-hidden="true"><path d={d}/></svg>;
}

const groups:{label:string;labelZh:string;ids:ShapePattern[]}[]=[
 {label:'Steady',labelZh:'平稳',ids:['even','sips','pulses','box']},
 {label:'Eight changing rounds',labelZh:'八轮变化',ids:['refill','sustain','ratio','expand']},
];

export default function BreathingLab(){
 const {lang}=useLanguage(),zh=lang==='zh';
 const [settings,setSettings]=useState<ShapeSettings>({pattern:'even',...patternInfo('even').start});
 const [bpm,setBpm]=useState(60),[playing,setPlaying]=useState(false),[beats,setBeats]=useState(0),[sound,setSound]=useState(true),[visual,setVisual]=useState<Visual>('line'),[cueSeed,setCueSeed]=useState(0),[audioError,setAudioError]=useState(false),[done,setDone]=useState(false);
 const audio=useRef<AudioContext|null>(null),nodes=useRef<OscillatorNode[]>([]),soundRef=useRef(sound);
 const reduced=useReducedMotion();
 // ?pattern=box (Dec 3, from a made warm-up): open on that pattern. Read once after mount, so the server render matches.
 // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the link once, after hydration.
 useEffect(()=>{const asked=new URLSearchParams(location.search).get('pattern');const info=asked&&shapePatterns.find(p=>p.id===asked);if(info)setSettings({pattern:info.id,...info.start})},[]);
 useEffect(()=>{soundRef.current=sound},[sound]);
 useEffect(()=>{
  if(!playing)return;
  const end=lengthInBeats(settings),beat=60/bpm,lookahead=.12/beat;
  let frame=0,nextTick=0,cuedTo=0;const start=performance.now(),audioStart=audio.current?.currentTime??0;
  const cued=new Set<number>();
  const tick=()=>{const current=(performance.now()-start)/1000/beat;
   if(current>=end){setPlaying(false);setBeats(0);setDone(true);return}
   setBeats(current);
   const ctx=audio.current,on=soundRef.current&&ctx?.state==='running';
   // A tone at the start of every piece, booked a little ahead on the audio clock.
   if(current+lookahead>cuedTo){
    for(const s of segmentStarts(cuedTo,Math.min(end,current+lookahead),settings)){
     const key=Math.round(s.at*1000);if(cued.has(key))continue;cued.add(key);
     const [frequency,length]=pieceTone[s.segment.piece];
     if(on)tone(ctx!,Math.max(ctx!.currentTime,audioStart+s.at*beat),frequency,.09,length,nodes.current);
    }
    cuedTo=current+lookahead;
   }
   while(nextTick<=current+lookahead&&nextTick<end){
    // No tick on a beat that already has a piece's tone.
    const s=shapeAt(nextTick,settings),into=nextTick-s.startedAt;
    if(on&&into>.05)tone(ctx!,Math.max(ctx!.currentTime,audioStart+nextTick*beat),1046.5,.035,.06,nodes.current);
    nextTick++;
   }
   frame=requestAnimationFrame(tick);
  };tick();
  const hide=()=>{if(document.hidden)setPlaying(false)};document.addEventListener('visibilitychange',hide);
  // Keep the screen awake while the exercise runs.
  let lock:WakeLockSentinel|null=null,released=false;
  navigator.wakeLock?.request('screen').then(l=>{if(released)void l.release();else lock=l}).catch(()=>{/* Not allowed here; the exercise still runs. */});
  return()=>{released=true;void lock?.release();cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',hide);nodes.current.forEach(o=>{try{o.stop()}catch{/* The tone may have already ended. */}});nodes.current=[]};
 },[playing,bpm,settings]);
 useEffect(()=>()=>{const ctx=audio.current;audio.current=null;if(ctx&&ctx.state!=='closed')void ctx.close().catch(()=>{/* Already closed. */})},[]);
 const stop=()=>{setPlaying(false);setBeats(0);setDone(false)};
 const update=(key:'inhale'|'exhale'|'hold',value:number)=>{stop();setSettings(s=>({...s,[key]:Math.max(key==='hold'?0:.5,Math.min(key==='hold'?8:20,value))}))};
 const choose=(id:ShapePattern)=>{stop();setSettings({pattern:id,...patternInfo(id).start})};
 const start=async()=>{if(playing){stop();return}setAudioError(false);setDone(false);try{audio.current??=new AudioContext();await audio.current.resume()}catch{setAudioError(true)}setBeats(0);setCueSeed(Math.floor(Math.random()*10000));setPlaying(true)};

 const sample=shapeAt(beats,settings),piece=sample.segment.piece;
 const inhale=sample.phase==='Inhale',moving=playing&&!reduced;
 const word=playing?pieceWord(piece,zh):(zh?'准备':'Ready');
 const cueOptions=(zh?cueBankZh:cueBank)[sample.phase],cue=cueOptions[Math.floor(Math.abs(Math.sin((sample.round*3+cueSeed+sample.phase.length)*12.9898))*10000)%cueOptions.length];
 const changing=changes(settings.pattern);
 const info=patternInfo(settings.pattern);
 const message=done?(zh?`${ROUNDS}轮完成。`:`${ROUNDS} rounds done.`):!playing?(zh?(info.detailZh||aboutZh[settings.pattern]):info.detail):cue;
 const partLine=playing&&sample.parts?(zh?`第 ${sample.part} / ${sample.parts} 次`:`${sample.part} of ${sample.parts}`):'';
 const flowerProgress=sample.progress;

 return <main className="breathing-lab" data-playing={playing||undefined}>
  <header className="bl-header"><h1>{zh?"呼吸实验室":"Breathing Lab"}</h1></header>
  <div className="bl-workspace">
   <nav className="bl-exercises" aria-label={zh?"呼吸练习":"Breathing exercises"}>
    {groups.map(group=><div className="bl-group" key={group.label}>
     <h2 className="card-label">{zh?group.labelZh:group.label}</h2>
     {group.ids.map(id=>{const p=patternInfo(id);return <button key={id} aria-pressed={settings.pattern===id} onClick={()=>choose(id)}>
      <PatternShape settings={{pattern:id,...p.start}}/>
      <strong>{zh?p.nameZh:p.name}</strong>
     </button>})}
    </div>)}
   </nav>
   <div className="bl-stage-column">
    <section className={`bl-stage bl-stage--${visual}`} aria-label={zh?"呼吸动画":"Breathing visualization"}>
     <div className="bl-readout">
      <div className="bl-readout__words">
       <p className="bl-word" key={playing?`word-${sample.round}-${sample.index}`:'word-idle'} aria-live="polite">{word}{partLine&&<span className="bl-part">{partLine}</span>}</p>
       <p className="bl-cue" key={done?'cue-done':playing?`cue-${sample.phase}`:'cue-idle'}>{message}</p>
      </div>
      <p className="bl-count" aria-label={zh?`第 ${sample.beat} 拍，共 ${Math.ceil(sample.phaseBeats)} 拍`:`Beat ${sample.beat} of ${Math.ceil(sample.phaseBeats)}`}>{playing?sample.beat:0}<span> / {Math.ceil(sample.phaseBeats)}</span></p>
     </div>
     <div className="bl-scene">
      {visual==='line'?<div className="bl-follow">
        <BreathLandscape settings={settings} beats={playing?beats:0} playing={playing} reduced={reduced} zh={zh}/>
        <BreathLungs settings={settings} fullness={playing?sample.fullness:0} piece={piece} zh={zh}/>
       </div>
      :(visual==='body'||visual==='embouchure')?<Suspense fallback={<div className="bl-loading">{zh?"正在加载模型…":"Loading model…"}</div>}><BodyView key={visual} mode={visual} fullness={sample.fullness} inhale={inhale} time={beats*60/bpm} running={playing} hold={sample.phase==='Hold'}/></Suspense>
      :<svg className="bl-illustration" viewBox="0 0 480 460" role="img" aria-label={zh?(inhale?'花朵随吸气展开':'三个球随水平气流移动'):(inhale?'Flower opening as you inhale':'Three balls moving in a horizontal left-to-right airstream')}>
       {inhale?<g><path d="M240 365 Q220 300 240 230" fill="none" stroke="#759365" strokeWidth="9" strokeLinecap="round"/><path d="M233 320 Q140 300 172 266 Q231 269 233 320" fill="#a7bd99"/><g transform={`translate(240 200) scale(${.65+.35*sample.fullness})`}>{Array.from({length:8},(_,i)=><ellipse key={i} cx="0" cy="-57" rx="32" ry="68" fill={i%2?'#e7c8cc':'#efd9d6'} transform={`rotate(${i*45})`}/>)}<circle r="36" fill="#d5b876"/><circle r="22" fill="#e5cf96"/></g><path d="M180 398 Q220 370 200 340 M265 403 Q300 372 279 335" fill="none" stroke="#87b4c8" strokeWidth="5" strokeDasharray="8 14" strokeDashoffset={moving?-flowerProgress*90:0} opacity=".65"/></g>:<g><rect x="48" y="160" width="390" height="132" rx="20" fill="#e6eff0" stroke="#a5b9be" strokeWidth="3"/>{[186,226,266].map(y=><path key={y} d={`M25 ${y} H460`} stroke="#87b4c8" strokeWidth="4" strokeDasharray="14 16" strokeDashoffset={moving?-beats*35:0} opacity=".65"/>)}{[130,245,360].map((x,i)=><g key={x} transform={`translate(${x+(moving?Math.sin(beats*3+i*1.8)*9:0)} ${226+(moving?Math.sin(beats*4+i*2)*13:0)})`}><circle r="31" fill="#f7f2e7" stroke="#d6cbb5" strokeWidth="2"/><path d="M-18 -10 Q-11 -22 3 -21" stroke="white" strokeWidth="5" fill="none" strokeLinecap="round"/></g>)}<path d="M441 215 l14 11 -14 11" fill="none" stroke="#87b4c8" strokeWidth="4"/></g>}
      </svg>}
     </div>
    </section>
    {/* What the stage shows: the studio's view switch, words only. */}
    <div className="view-switch bl-visuals" role="group" aria-label={zh?"动画":"Visual"}>{visuals.map(([id,en,zhLabel])=><button key={id} type="button" aria-pressed={visual===id} onClick={()=>setVisual(id)}>{zh?zhLabel:en}</button>)}</div>
   </div>
   {/* One compact panel: what the pattern is, the eight rounds (changing patterns only), the counts, then tempo and Start. */}
   <aside className="bl-controls">
    <div className="bl-about"><strong>{zh?info.nameZh:info.name}</strong><p>{zh?(info.detailZh||aboutZh[settings.pattern]):(info.detail)}</p></div>
    {changing&&<Sequence settings={settings as Settings} beats={beats} playing={playing}/>}
    <div className="bl-counts">{(['inhale','hold','exhale'] as const).map(key=><div className="bl-count-step" key={key}>
     <span>{zh?{inhale:settings.pattern==='sips'?'三次吸':'吸',hold:'停',exhale:settings.pattern==='pulses'?'四次呼':'呼'}[key]:{inhale:settings.pattern==='sips'?'3 sips':'In',hold:'Hold',exhale:settings.pattern==='pulses'?'4 pushes':'Out'}[key]}</span>
     <Stepper className="bl-stepper" value={settings[key]} min={key==='hold'?0:.5} max={key==='hold'?8:20} onStep={d=>update(key,settings[key]+d)}
      label={zh?`${{inhale:"吸气",hold:"停留",exhale:"呼气"}[key]}拍数`:`${{inhale:'Inhale',hold:'Hold',exhale:'Exhale'}[key]} beats`}
      decreaseLabel={zh?`${{inhale:"吸气",hold:"停留",exhale:"呼气"}[key]}减少拍数`:`${key} fewer beats`} increaseLabel={zh?`${{inhale:"吸气",hold:"停留",exhale:"呼气"}[key]}增加拍数`:`${key} more beats`}/>
    </div>)}
     <div className="bl-count-step">
      <span>{zh?'速度':'Tempo'}</span>
      <Stepper className="bl-stepper" value={bpm} min={40} max={120} editable onChange={value=>{stop();setBpm(Math.max(40,Math.min(120,value)))}}
       label={zh?"呼吸速度":"Breathing tempo"} decreaseLabel={zh?"慢一点":"Slower"} increaseLabel={zh?"快一点":"Faster"}/>
     </div>
     <div className="bl-count-step">
      <span>{zh?'声音':'Sound'}</span>
      <div className="view-switch bl-sound" role="group" aria-label={zh?"声音提示":"Sound cues"}>
       <button type="button" aria-pressed={sound} onClick={()=>setSound(true)}>{zh?'开':'On'}</button>
       <button type="button" aria-pressed={!sound} onClick={()=>setSound(false)}>{zh?'关':'Off'}</button>
      </div>
     </div>
    </div>
    <div className="bl-play-row">
     <button type="button" className="bl-start action-button" aria-pressed={playing} onClick={()=>void start()}><PracticeIcon name={playing?'stop':'play'}/>{playing?(zh?'停止':'Stop'):(zh?'开始':'Start')}</button>
    </div>
    {audioError&&<small className="bl-note" role="status">{zh?"声音不可用，呼吸动画仍可使用。":"Sound unavailable. The visual timer still works."}</small>}
   </aside>
  </div>
 </main>;
}

/** Chinese lines for the older patterns, whose English lines live in timing.ts. */
const aboutZh:Partial<Record<ShapePattern,string>>={
 even:'均匀地吸，均匀地呼。',
 refill:'吸气时间越来越短，呼气保持平稳。',
 sustain:'吸气不变，呼气越来越长。',
 ratio:'吸气变短的同时，呼气变长。',
 expand:'吸气和呼气都越来越长。',
};
