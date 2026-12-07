"use client";
import {CloseButton} from "./CloseButton";
import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {useMemo,useState} from 'react';
import {PracticeNotation} from './PracticeNotation';
import {PracticeIcon} from './PracticeIcon';
import {usePitchPractice} from './PitchPractice';
import {extractMeasures,relatedScale} from './practiceExcerpt';
import {runsFromXml,tupletsXml,groupedXml,randomGroupSizes,fermataPitchesXml,dotted,repeatedPairs,pausedGroups,splitOptions,passageShape,techniquesFor,evenStretch} from './practiceTechniques';
import {noDisplay,type PracticeDisplay} from './practiceDisplay';
import {useLanguage} from '../i18n/LanguageContext';
import type {PassageEvent} from './passageAnalysis';
import {useRhythmTap,type PassageRhythm} from './RhythmTap';
const NO_RHYTHM:PassageRhythm={clicks:[],countIn:[],length:0};
import './passage-guide.css';

type Mode='technique'|'pitch'|'rhythm';
const MODE_KEY='cookie:closeup-mode';
// Nov 23: exercises show on one line you scroll sideways (a quick preview), or every line wrapped to the width.
const WRAP_KEY='cookie:closeup-wrap';

/** Your bars are drawn at one size in every mode (Technique, Pitch, Rhythm), so switching modes never resizes them. */
const ORIGINAL_ZOOM=.8;

export function PassageGuide({xml,events,from,to,quarterBpm,numbers,onClose,sempreStaccato=false,initialDisplay=noDisplay,title,rhythm}:{xml:string;events:PassageEvent[];from:number;to:number;quarterBpm:number;numbers?:{from:string;to:string};onClose:()=>void;sempreStaccato?:boolean;/** The reader's View settings when the close-up opened; the toggles here start from them. */initialDisplay?:PracticeDisplay;/** The piece's name, for the pitch history. */title:string;/** Note starts and beat clicks for the Rhythm mode (tap the passage yourself). */rhythm?:PassageRhythm}){
  // Scale Studio's Back returns here (the piece), not to Exercises.
  const pathname=usePathname();
  const {t,lang}=useLanguage(),s=t.scoreViewer,zh=lang==="zh";
  const labels:Record<string,string>={"Original":"原谱","Dotted rhythm":"附点节奏","Long-short":"长短","Short-long":"短长","Pairs":"成对练习","Pairs ×2":"成对重复两次","Shifted pairs":"错位成对","Triplets":"三连音","Quintuplets":"五连音","Random groups":"随机分组","Groupings":"分组","Fermatas":"延长音","Hold a few":"延长部分音符","Groups of 3":"三音一组","Groups of 4":"四音一组"};
  const label=(text:string)=>zh?(labels[text]??text.replace(/^(\d+) as /,"$1 分为 ")):text;
  const [active,setActive]=useState<string|null>(null),[display,setDisplay]=useState(initialDisplay),repeat=false;
  // Full window (Dec 2): the close-up covers the score, for scrolling through many exercises. Not remembered.
  const [full,setFull]=useState(false);
  // Technique is the default; the last choice is remembered so reopening costs no click.
  const [wrapAll,setWrapAll]=useState(()=>{try{return localStorage.getItem(WRAP_KEY)==='1'}catch{return false}});
  const toggleWrap=()=>{const next=!wrapAll;setActive(null);setWrapAll(next);try{localStorage.setItem(WRAP_KEY,next?'1':'0')}catch{/* this visit only */}};
  const [mode,setMode]=useState<Mode>(()=>{try{const saved=localStorage.getItem(MODE_KEY);return saved==='pitch'||saved==='rhythm'?saved:'technique'}catch{return 'technique'}});
  const source=useMemo(()=>{try{return {xml:extractMeasures(xml,from,to),error:''}}catch(e){return {xml:'',error:zh?'无法打开这些小节。':e instanceof Error?e.message:'Could not open these measures.'}}},[xml,from,to,zh]);
  const pitch=usePitchPractice({xml:source.xml,title,on:mode==='pitch',silence:active!==null,onStart:()=>setActive(null)});
  const rhythmTap=useRhythmTap({xml:source.xml,rhythm:rhythm??NO_RHYTHM,quarterBpm,zh});
  const choose=(next:Mode)=>{setActive(null);setMode(next);try{localStorage.setItem(MODE_KEY,next)}catch{/* The choice lasts for this visit. */}};
  const runs=useMemo(()=>{try{return source.xml?runsFromXml(source.xml):[]}catch{return []}},[source.xml]);
  const shape=useMemo(()=>{try{return source.xml?passageShape(source.xml):{kind:'empty' as const}}catch{return {kind:'empty' as const}}},[source.xml]);
  // Dotted rhythms, pairs and groups rewrite the rhythm, so they are only for an even, untied run of four or more.
  // Dec 7: otherwise they work on the longest even run inside the selection (a held note, then a fast run).
  const stretch=useMemo(()=>{if(shape.kind==='uniform'||!source.xml)return null;try{return evenStretch(source.xml)}catch{return null}},[shape.kind,source.xml]);
  const drillRuns=useMemo(()=>shape.kind==='uniform'?runs:stretch?.runs??[],[shape.kind,runs,stretch]);
  const drills=(shape.kind==='uniform'||!!stretch)&&techniquesFor(drillRuns).length>0;
  // Drills are written in sixteenths; played this much faster (or slower), their notes move at the written notes' speed.
  const drillBpm=shape.kind==='uniform'?quarterBpm*shape.perQuarter/4:stretch?quarterBpm*stretch.perQuarter/4:quarterBpm;
  const ctx=useMemo(()=>({key:source.xml.match(/<key[ >][\s\S]*?<\/key>/)?.[0],clef:source.xml.match(/<clef[ >][\s\S]*?<\/clef>/)?.[0]}),[source.xml]);
  const scale=useMemo(()=>relatedScale(events,source.xml),[events,source.xml]);
  // Random groups opens on a different pattern each time (Shuffle steps on from there).
  const [seed,setSeed]=useState(1),[groupSeed,setGroupSeed]=useState(()=>1+Math.floor(Math.random()*100000));
  type Row={id:string;title:string;xml:string;gen?:boolean;/** Beams written in the music: drawn as written, not auto-beamed by the beat. */beamed?:boolean;shuffle?:()=>void};
  // Exercises in sections; each row is just its name and the music.
  const sections=useMemo(()=>{
    const list:{title:string;rows:Row[]}[]=[],count=runs.flat().length;
    if(drills){
      list.push({title:'Dotted rhythm',rows:[{id:'ls',title:'Long-short',gen:true,xml:dotted(drillRuns,'longShort',ctx)},{id:'sl',title:'Short-long',gen:true,xml:dotted(drillRuns,'shortLong',ctx)}]});
      list.push({title:'Pairs',rows:[{id:'pairs',title:'Pairs ×2',gen:true,xml:repeatedPairs(drillRuns,false,ctx)},{id:'shifted',title:'Shifted pairs',gen:true,xml:repeatedPairs(drillRuns,true,ctx)}]});
      list.push({title:'Groups',rows:[{id:'g3',title:'Groups of 3',gen:true,beamed:true,xml:pausedGroups(drillRuns,3,ctx)},{id:'g4',title:'Groups of 4',gen:true,beamed:true,xml:pausedGroups(drillRuns,4,ctx)}]});
    }
    const groupings:Row[]=count>=3?[{id:'triplets',title:'Triplets',xml:tupletsXml(runs,3,ctx)},{id:'quintuplets',title:'Quintuplets',xml:tupletsXml(runs,5,ctx)},{id:'random',title:'Random groups',xml:groupedXml(runs,randomGroupSizes(count,groupSeed),ctx),shuffle:()=>setGroupSeed(v=>v+1)}]:[];
    if(source.xml){try{splitOptions(source.xml).forEach(o=>groupings.push({id:'split'+o.title,title:o.title,xml:o.xml}))}catch{/* No tuplets to regroup. */}}
    if(groupings.length)list.push({title:'Groupings',rows:groupings});
    if(count)list.push({title:'Fermatas',rows:[{id:'fermata',title:'Hold a few',xml:fermataPitchesXml(runs,seed,ctx),shuffle:()=>setSeed(v=>v+1)}]});
    return list;
  },[runs,drillRuns,ctx,source.xml,seed,groupSeed,drills]);
  const low=Math.min(from,to),high=Math.max(from,to);
  const player=(id:string,score:string,name:string,staccato=false,autoBeam=false,shown?:PracticeDisplay,tone?:{marks:Parameters<typeof PracticeNotation>[0]['marks'];onNote:(event:number)=>void},hideTime=autoBeam,bpm=quarterBpm)=><PracticeNotation marks={tone?.marks} onNote={tone?.onNote} autoBeam={autoBeam} hideTime={hideTime} zoom={id==='original'?ORIGINAL_ZOOM:.65} xml={score} label={name} quarterBpm={bpm} playing={active===id} onPlay={()=>setActive(id)} onStop={()=>setActive(null)} loop={repeat} sempreStaccato={staccato} display={shown} wrap={wrapAll&&id!=='original'}/>;
  const flip=(next:PracticeDisplay)=>{setActive(null);setDisplay(next)};
  const cycleNames=()=>flip({...display,names:display.names==='off'?'names':display.names==='names'?'solfege':'off'});
  const namesLabel=display.names==='off'?s.noteDisplay:display.names==='names'?s.noteNames:s.solfege;
  // The View panel's own three toggles (same glyphs and wording), icon only here.
  const toggles:{glyph:'noteNames'|'beatSticks'|'sharp'|'wrapLines'|'fullscreen'|'exitFullscreen';label:string;on:boolean;onClick:()=>void}[]=[
    {glyph:'noteNames',label:namesLabel,on:display.names!=='off',onClick:cycleNames},
    {glyph:'beatSticks',label:s.rhythm,on:display.rhythm,onClick:()=>flip({...display,rhythm:!display.rhythm})},
    {glyph:'sharp',label:s.accidentals,on:display.accidentals,onClick:()=>flip({...display,accidentals:!display.accidentals})},
    {glyph:'wrapLines',label:zh?'显示所有行':'Show every line',on:wrapAll,onClick:toggleWrap},
    {glyph:full?'exitFullscreen':'fullscreen',label:full?(zh?'退出全窗口':'Exit full window'):(zh?'全窗口':'Full window'),on:false,onClick:()=>setFull(v=>!v)}];
  // Your bars, centred in their grey card with no "Original" label: every mode shows them first, so the card says it.
  const original=(marks?:Parameters<typeof PracticeNotation>[0]['marks'],onNote?:(event:number)=>void)=><div className="passage-guide__row passage-guide__row--original">{player('original',source.xml,'original',sempreStaccato,false,display,marks?{marks,onNote:onNote!}:undefined)}</div>;
  return <section className="passage-guide" data-full={full?"":undefined} aria-label={zh?"乐谱近看":"Music close-up"}>
    <header className="passage-guide__heading"><h2>{(()=>{const a=numbers?.from??low,b=numbers?.to??high;return a===b?`${zh?"第":"Bar "}${a}${zh?" 小节":""}`:(zh?`第 ${a} 至 ${b} 小节`:`Bars ${a} to ${b}`)})()}</h2>
      <div className="passage-guide__modes view-switch" role="group" aria-label={zh?"练习":"Practice"}>{(['technique','pitch',...(rhythm?['rhythm']:[])] as Mode[]).map(m=><button type="button" key={m} aria-pressed={mode===m} onClick={()=>choose(m)}>{m==='technique'?(zh?'技巧':'Technique'):m==='pitch'?(zh?'音准':'Pitch'):(zh?'节奏':'Rhythm')}</button>)}</div>
      <div className="passage-guide__options">{toggles.map(x=><button type="button" key={x.glyph} className="passage-guide__icon has-tip" data-tip={x.label} aria-label={x.label} aria-pressed={x.on} onClick={x.onClick}><PracticeIcon name={x.glyph}/></button>)}</div>
      {/* Mark up's close button: same icon, size and colour, no hover fill. */}<CloseButton className="passage-guide__close markup-close" label={zh?"关闭近看":"Close close-up"} onClick={onClose}/></header>
    {source.error?<p role="alert">{source.error}</p>:<div className="passage-guide__list">
      {/* Rhythm: the passage wraps to the panel's width (no sideways scrolling), with the tap results under its notes. */}
      {mode==='rhythm'&&rhythm?<div className="passage-guide__row passage-guide__row--original passage-guide__row--rhythm"><PracticeNotation zoom={ORIGINAL_ZOOM} xml={source.xml} label="original" quarterBpm={quarterBpm} playing={active==='original'} onPlay={()=>setActive('original')} onStop={()=>setActive(null)} sempreStaccato={sempreStaccato} wrap marks={rhythmTap.marks}/></div>
        :original(mode==='pitch'?pitch.marks:undefined,mode==='pitch'?pitch.onNote:undefined)}
      {mode==='pitch'&&pitch.panel}
      {mode==='rhythm'&&rhythm&&rhythmTap.panel}
      {/* Kept mounted while Pitch is open, so coming back to Technique does not redraw every exercise. */}
      {/* Each exercise is a small card, as wide as its music: the music, then its name and Listen under it. Cards sit
          side by side and wrap, so short exercises do not each take a whole row. */}
      <div className="passage-guide__technique" hidden={mode!=='technique'}>
        {/* Why the rhythm drills are missing, first, so it is read before the cards that are there. */}
        <div className="passage-guide__cards-flow" data-wrap={wrapAll?'':undefined}>
        {scale&&<div className="passage-guide__card">{player('scale',scale.xml,scale.label)}<h3>{scale.label}<Link href={`/flute-studio/exercises/scales?key=${encodeURIComponent(scale.key)}&type=${scale.type}${'form' in scale&&scale.form==='arpeggio'?'&form=arpeggio':''}&back=${encodeURIComponent(pathname)}`}>{zh?"音阶练习 ›":"Scale Studio ›"}</Link></h3></div>}
        {sections.flatMap(section=>section.rows).map(r=><div className="passage-guide__card" key={r.id}>{player(r.id,r.xml,r.title.toLowerCase(),false,!!r.gen&&!r.beamed,undefined,undefined,true,r.gen?drillBpm:quarterBpm)}<h3>{label(r.title)}{r.shuffle&&<button type="button" className="passage-guide__shuffle" onClick={()=>{setActive(null);r.shuffle!()}}>{zh?"重新排列":"Shuffle"}</button>}</h3></div>)}
        </div>
        {!sections.length&&!scale&&<p className="passage-guide__none">{zh?"选择更多音符生成练习，或选择音准检查这些音符。":"Select a few more notes for exercises, or pick Pitch to check these."}</p>}
      </div>
    </div>}
  </section>;
}
