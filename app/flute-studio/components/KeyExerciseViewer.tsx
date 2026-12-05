"use client";
import {ToolbarTempo} from "./ToolbarTempo";
import {useEffect,useMemo,useRef,useState} from "react";
import {TEMPO_MIN,TEMPO_MAX} from "../lib/scoreTempo";
import {ScoreViewer,type ScoreViewerConfig} from "./ScoreViewer";
import {useLanguage} from "../i18n/LanguageContext";
import {filterKeySections,keyDroneChanges} from "../lib/keySections.js";
import {TAFFANEL_ARTICULATIONS,applyArticulation} from "../lib/articulations.js";
import {ArticulationGlyph} from "../exercises/scales/notationGlyphs";
// Four notes per tile are enough (Nov 20): every pattern repeats within a beat, and a slur still open after the
// fourth note runs off the edge, which tells "slur all 8" from "slur 4" and shows No. 8 crossing the beat.
const tileMarks=(pattern:string)=>pattern.slice(0,4);
import {ReaderPopover} from "./ReaderPopover";
import {ScoreTempoMarks} from "./ScoreTempoMarks";
import {KeyNameAlign} from "./KeyNameAlign";
import {KeySelection} from "./KeySelection";
import {PracticeIcon,SpectrumDef} from "./PracticeIcon";
import "../exercises/scales/scale-book.css";
import {usePracticeTempoMarks} from "../lib/practiceTempoMarks";

/**
 * A book exercise that takes one pattern through key after key (Reichert, Taffanel & Gaubert No. 4).
 * `singleTempo`: one tempo and one tally for the whole exercise instead of one per key (Taffanel sits
 * between a scale book and an exercise, Nov 20). `articulations`: the book prints plain notes and asks for
 * one articulation pattern at a time, chosen in Customize and drawn over every key.
 */
export default function KeyExerciseViewer({config,sections:sourceSections,stepper,singleTempo=false,articulations=false,pinnedTempo=true,startOnNewLine=false,customizeExtra,xml:givenXml,unmetered=false}:{config:ScoreViewerConfig;/** No bar lines (Moyse's wedge, Dec 3), as in Scale Studio. */unmetered?:boolean;sections:{id:string;label:string;short?:string;group?:string}[];stepper:React.ReactNode;singleTempo?:boolean;articulations?:boolean;pinnedTempo?:boolean;/** More choices in Customize, after Keys (Daily exercises: Range). */customizeExtra?:React.ReactNode;/** The score itself, already built (Daily exercises): no fetch, and the reader engraves once instead of twice. */xml?:string;/** Each key starts its own line (melodies: one tune a row). */startOnNewLine?:boolean}){
  const sections=sourceSections.map(s=>({...s,label:s.label.replace(/^[a-g]/,letter=>letter.toUpperCase()).replace(/\b(major|minor)\b/g,word=>word[0].toUpperCase()+word.slice(1))}));
  const {lang}=useLanguage(),zh=lang==="zh";
  const [selected,setSelected]=useState(()=>sections.map(s=>s.id));
  // The keys themselves can change (Daily exercises' Range): start again from all of them.
  const sectionIds=sections.map(s=>s.id).join("|");
  const [shownIds,setShownIds]=useState(sectionIds);
  if(shownIds!==sectionIds){setShownIds(sectionIds);setSelected(sectionIds.split("|"))}
  const [tempos,setTempos]=useState<Record<string,number>>({});
  const [savedTempoMarks,setTempoMarks]=usePracticeTempoMarks();
  // Melodies open on high notes, so a tempo pinned over the first bar sits on the music (Nov 23): they keep the toolbar tempo only.
  const tempoMarks=pinnedTempo&&savedTempoMarks;
  const [activeKey,setActiveKey]=useState<string|null>(null);
  const [prefsLoaded,setPrefsLoaded]=useState(false);
  const tempoKey=`cookie:reichert:tempos:${config.id}`;
  // Restore browser-only tempos before enabling persistence.
  // Unreadable saved tempos are left alone, not replaced by an empty list (Nov 26); only real tempos are taken.
  const tempoReadable=useRef(true);
  /** The tempo entry the toolbar shows, and the reader's controls, for a tempo saved in another tab. */
  const shownTempo=useRef("");
  const readerRef=useRef<{setTempo:(bpm:number)=>void}|null>(null);
  useEffect(()=>{
    const load=(text:string|null)=>{
      let saved:unknown=null;
      try{saved=JSON.parse(text||"{}")}catch{saved=null}
      tempoReadable.current=!!saved&&typeof saved==="object"&&!Array.isArray(saved);
      if(!tempoReadable.current)return null;
      const next=Object.fromEntries(Object.entries(saved as Record<string,unknown>)
        .filter((pair):pair is [string,number]=>typeof pair[1]==="number"&&Number.isFinite(pair[1])&&pair[1]>0));
      setTempos(next);
      return next;
    };
    let text:string|null=null;try{text=localStorage.getItem(tempoKey)}catch{tempoReadable.current=false}
    load(text);
    // Browser-only tempos are restored after SSR hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPrefsLoaded(true);
    // Another tab saving this book's tempos (Nov 26): take them, so this one never writes an older copy back over them.
    // The toolbar's tempo box follows too, when the other tab changed the tempo of the key it is showing.
    const onStorage=(event:StorageEvent)=>{
      if(event.key!==tempoKey)return;
      const value=load(event.newValue)?.[shownTempo.current];
      if(value)readerRef.current?.setTempo(value);
    };
    window.addEventListener("storage",onStorage);
    return()=>window.removeEventListener("storage",onStorage);
  },[tempoKey]);
  // Written only when it changed, so two open tabs don't keep saving the same map back and forth.
  useEffect(()=>{if(prefsLoaded&&tempoReadable.current)try{const next=JSON.stringify(tempos);if(localStorage.getItem(tempoKey)!==next)localStorage.setItem(tempoKey,next)}catch{/* Storage can be unavailable or invalid. */}},[tempos,prefsLoaded,tempoKey]);
  const [newLines,setNewLines]=useState(startOnNewLine);
  const articulationKey=`cookie:key-exercise:articulation:${config.id}`;
  const [articulation,setArticulation]=useState("1");
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(()=>{if(articulations)try{const saved=localStorage.getItem(articulationKey);if(saved&&(saved==="random"||TAFFANEL_ARTICULATIONS.some(a=>a.id===saved)))setArticulation(saved)}catch{/* Storage can be unavailable. */}},[articulations,articulationKey]);
  // Random (Dec 4, like Long tones' dynamics): each key its own pattern; tapping Random again shuffles.
  const [shuffleSeed,setShuffleSeed]=useState(()=>Math.floor(Math.random()*1e9));
  const chooseArticulation=(id:string)=>{if(id==="random"&&articulation==="random")setShuffleSeed(seed=>seed+1);setArticulation(id);try{localStorage.setItem(articulationKey,id)}catch{/* Keep the choice for this visit. */}};
  const [fetchedXml,setXml]=useState("");
  const xml=givenXml??fetchedXml;
  const [error,setError]=useState(false);
  useEffect(()=>{if(givenXml!==undefined)return;const abort=new AbortController();fetch(config.asset,{signal:abort.signal}).then(r=>{if(!r.ok)throw new Error("Score unavailable");return r.text()}).then(setXml).catch(e=>{if(e.name!=="AbortError")setError(true)});return()=>abort.abort()},[config.asset,givenXml]);
  const asset=useMemo(()=>{if(!xml||!selected.length)return config.asset;const filtered=filterKeySections(xml,selected,newLines);return articulations?applyArticulation(filtered,articulation,shuffleSeed):filtered},[xml,selected,newLines,config.asset,articulations,articulation,shuffleSeed]);
  const chosenArticulation=TAFFANEL_ARTICULATIONS.find(a=>a.id===articulation);
  const customize=<ReaderPopover label={zh?"自定义音阶":"Customize scales"} trigger={<><SpectrumDef id="reichert-spectrum"/><PracticeIcon name="settings" gradient="reichert-spectrum"/><span className="scale-book__scales-label">{zh?"自定义":"Customize"}</span></>} className="tool has-tip scale-book__scales-trigger">
    <div className="scale-book__panel-body"><div className="key-select"><p className="scale-book__field-label">{zh?"调性":"Keys"}</p><KeySelection options={sections.map(s=>({...s,label:s.short??s.label.replace(/ (major|minor)$/i,""),group:s.group?(zh?({Up:"向上",Down:"向下"} as Record<string,string>)[s.group]??s.group:s.group):/minor$/i.test(s.label)?(zh?"小调":"Minor"):/major$/i.test(s.label)?(zh?"大调":"Major"):(zh?"结尾":"Ending")}))} selected={selected} onChange={setSelected} zh={zh}/></div>{customizeExtra}{articulations&&<><p className="scale-book__field-label">{zh?"运音":"Articulation"}</p><div className="scale-book__preset-grid scale-book__preset-grid--three" role="group" aria-label={zh?"运音":"Articulation"}>{TAFFANEL_ARTICULATIONS.map(a=><button type="button" key={a.id} className={articulation===a.id?"scale-book__preset selected":"scale-book__preset"} aria-pressed={articulation===a.id} aria-label={a.pattern?`${a.id}: ${zh?a.zh:a.en}`:(zh?a.zh:a.en)} onClick={()=>chooseArticulation(a.id)}>{a.pattern?<><i className="scale-book__preset-number" aria-hidden="true">{a.id}</i><ArticulationGlyph marks={tileMarks(a.pattern)}/></>:(zh?"无":"None")}</button>)}<button type="button" className={articulation==="random"?"scale-book__preset selected":"scale-book__preset"} aria-pressed={articulation==="random"} title={articulation==="random"?(zh?"再点一次换一组":"Tap again to shuffle"):undefined} onClick={()=>chooseArticulation("random")}>{zh?"随机":"Random"}</button></div>{/* None explains itself (Dec 2): no line under it. */}{articulation==="random"&&<p className="scale-book__articulation-note">{zh?"每个调一种运音，再点随机换一组":"A different pattern for each key. Tap Random again to shuffle"}</p>}{chosenArticulation?.pattern&&<p className="scale-book__articulation-note">{zh?chosenArticulation.zh:chosenArticulation.en}</p>}</>}<p className="scale-book__field-label">{zh?"换行":"Line breaks"}</p><div className="view-switch panel-switch" role="group" aria-label={zh?"换行":"Line breaks"}>{[false,true].map(value=><button type="button" key={String(value)} aria-pressed={newLines===value} onClick={()=>setNewLines(value)}>{value?(zh?"另起一行":"Start on a new line"):(zh?"接续上一个":"Continue from previous")}</button>)}</div>{error&&<p role="alert">{zh?"无法载入乐谱，请刷新。":"Could not load the score. Please reload."}</p>}</div>
  </ReaderPopover>;
  const visible=sections.filter(s=>selected.includes(s.id));
  const tempoFor=(id:string)=>tempos[singleTempo?"all":id]??config.defaultTempo??60;
  const setTempo=(id:string,value:number)=>{setActiveKey(id);setTempos(current=>({...current,[singleTempo?"all":id]:Math.max(TEMPO_MIN,Math.min(TEMPO_MAX,Math.round(value)))}))};
  const shownKey=activeKey&&selected.includes(activeKey)?activeKey:visible[0]?.id??"";
  // eslint-disable-next-line react-hooks/refs
  shownTempo.current=singleTempo?"all":shownKey;
  let event=0;
  const starts=new Map<string,number>();
  if(xml)for(const match of asset.matchAll(/<measure\b[^>]*>[\s\S]*?<\/measure>/g)){const id=match[0].match(/\bid="([^"]+)"/)?.[1];if(id&&!starts.has(id))starts.set(id,event);event+=(match[0].match(/<note\b/g)||[]).length}
  return <ScoreViewer unmetered={unmetered} config={{...config,asset,defaultTempo:tempoFor(shownKey),smartDrone:xml&&selected.length?keyDroneChanges(asset):undefined}} headerActions={controls=>{readerRef.current=controls;return stepper}}
    extraSystemSpacing={tempoMarks?3:0} practiceTempo={pinnedTempo?{value:tempoMarks,onChange:setTempoMarks}:undefined}
    onTempoChange={value=>{const id=activeKey&&selected.includes(activeKey)?activeKey:visible[0]?.id;if(id)setTempo(id,value)}}
    scoreMarks={tempoMarks?context=><ScoreTempoMarks root={context.root} version={context.version} zh={zh} marks={(singleTempo?visible.slice(0,1):visible).map(s=>({id:s.id,label:s.label,tempo:tempoFor(s.id),
      // Tally per key, like Scale Studio (TODO "Reichert tally", built Nov 20 as the swappable pick). For one count per
      // exercise instead, key every mark on `reichert:${config.id}` and show the pill on the first mark only.
      rep:singleTempo?{key:`reichert:${config.id}`,title:`${config.composer?.split(" ").pop()??""} ${config.title}`.trim(),kind:"exercise" as const}:{key:`reichert:${config.id}:${s.id}`,title:`${config.composer?.split(" ").pop()??""} ${config.title}, ${s.label}`.trim(),kind:"exercise" as const}}))} onChange={(id,value)=>{setTempo(id,value);context.controls.setTempo(value)}} soundingId={context.controls.metronome?activeKey:null} onSound={(id,value)=>{const running=context.controls.metronome&&activeKey===id;setTempo(id,value);context.controls.setTempo(value);if(running||!context.controls.metronome)context.controls.toggleMetronome()}}/>:pinnedTempo?undefined:context=><KeyNameAlign root={context.root} version={context.version} labels={visible.map(s=>s.label)}/>}
    settings={reader=><>{customize}{!singleTempo&&<ReaderPopover label={zh?"练习速度":"Tempos"} trigger={<><PracticeIcon name="tempo"/>{zh?"速度":"Tempos"}</>} className="tool has-tip"><div className="scale-book__tempo-list">{visible.map(s=><div className="scale-reader__tempo" key={s.id}><span className="scale-book__tempo-label"><b>{s.label}</b></span><div className="scale-book__metronome"><ToolbarTempo key={tempoFor(s.id)} value={tempoFor(s.id)} onStep={d=>{const v=tempoFor(s.id)+d;setTempo(s.id,v);reader.setTempo(v)}} slower={zh?`${s.label}：降低速度`:`${s.label}: slower`} faster={zh?`${s.label}：提高速度`:`${s.label}: faster`} input={{"aria-label":zh?`${s.label}：练习速度（每分钟拍数）`:`${s.label}: practice tempo in BPM`,defaultValue:tempoFor(s.id),onBlur:e=>{const n=Math.round(Number(e.target.value));if(e.target.value.trim()!==""&&n>=TEMPO_MIN&&n<=TEMPO_MAX){setTempo(s.id,n);reader.setTempo(n)}else e.target.value=String(tempoFor(s.id))},onKeyDown:e=>{if(e.key==="Enter")e.currentTarget.blur()}}}/><button type="button" className="scale-book__row-tool" aria-label={zh?`${s.label}：从这里播放`:`${s.label}: play from here`} onClick={()=>{setTempo(s.id,tempoFor(s.id));reader.setTempo(tempoFor(s.id));reader.playFromEvent(starts.get(s.id)??0)}}><PracticeIcon name="play"/></button><button type="button" className="scale-book__row-tool" aria-label={zh?`${s.label}：节拍器`:`${s.label}: metronome`} aria-pressed={reader.metronome&&activeKey===s.id} onClick={()=>{const running=reader.metronome&&activeKey===s.id;setTempo(s.id,tempoFor(s.id));reader.setTempo(tempoFor(s.id));if(running||!reader.metronome)reader.toggleMetronome()}}><PracticeIcon name="metronome"/></button></div></div>)}</div><button type="button" className="reader-settings-reset" aria-pressed={tempoMarks} onClick={()=>setTempoMarks(!tempoMarks)}>{tempoMarks?(zh?"隐藏乐谱上的练习速度":"Hide practice tempo on the page"):(zh?"在乐谱上显示练习速度":"Show practice tempo on the page")}</button></ReaderPopover>}</>}
    lineBreak={{value:newLines,onChange:setNewLines}} stage={!selected.length?<div className="custom-score-heading" style={{textAlign:"center",padding:"40px 24px"}}><h1>{config.title}</h1><div className="score-composer">{config.composer}</div></div>:undefined}/>;
}
