"use client";
import {TonePracticeReader} from "./TonePracticeReader";
import {ReaderPopover} from "../../components/ReaderPopover";
import {PracticeIcon,SpectrumDef} from "../../components/PracticeIcon";
import {useEffect,useMemo,useRef,useState} from "react";
import {useLanguage} from "../../i18n/LanguageContext";
import {savedSpan} from "../../lib/noteSpan";
import {type RangePresetId,type ToneSpan,HIGHEST_MIDI,LOWEST_MIDI,OCTAVES,PITCH_CLASSES,RANGE_PRESETS,midiFor,octaveOf,pitchClassOf,heldNotesMusicXML,longToneMusicXML,noteName,patternById,octavePattern,harmonicPattern,bendPattern,toneIntervals,withPrintedDynamics,DYNAMIC_SHAPES,dynamicsOn,reshuffleDynamics,dynamicShape,type DynamicShapeId} from "./long-tone-score";
import {DynamicShapeGlyph} from './DynamicGlyphs';
import {heldNoteSections,toneBlocks} from "./long-tone-score";
import "../scales/scale-book.css";

/**
 * Long tones, built the way Scale Studio is: the exercise is generated
 * from a description rather than stored as a file, and the reader supplies
 * everything that is not the music itself — playback, drone, metronome,
 * per-exercise tempo, PDF.
 *
 * The settings are deliberately few, and fewer than they were. These
 * exercises carry someone else's name, so following the book is the point
 * — the range is the one thing the student genuinely has to set, because
 * it is a fact about them rather than about the exercise, and it is shared
 * by everything on the page.
 */
const preferenceKey="cookie:long-tones:preferences:v1";
const EXERCISES=["held","sonorite","octaves","harmonics","bends"] as const;
type Exercise=(typeof EXERCISES)[number];

export default function LongToneStudio(){
  const {lang}=useLanguage(),zh=lang==="zh";
  // Two exercises, not five: the four Moyse numbers are one exercise at
  // four spacings, so the spacing is its own control.
  const [exercise,setExercise]=useState<Exercise>("held");
  // The setup a link opened with and the saved one it covers (see the load effect); null once you change it.
  const linkSetup=useRef<{exercise:Exercise;dynamics:DynamicShapeId;base:{exercise:Exercise;dynamics:DynamicShapeId}}|null>(null);
  const [patternId,setPatternId]=useState("moyse-1");
  const [rangeId,setRangeId]=useState<RangePresetId>("standard");
  const [custom,setCustom]=useState<ToneSpan>({low:60,high:96});
  const [newLines,setNewLines]=useState(false);
  // How each held note or breath is shaped (Nov 25): crescendo, diminuendo, swell... As written by default.
  const [dynamics,setDynamics]=useState<DynamicShapeId>("none");
  // The panel is opened from the breadcrumb above the music as well as
  // from its own button, so its open state lives here rather than inside
  // the popover — and `focus` says which group to jump to when it opens.
  const [panelOpen,setPanelOpen]=useState(false);
  const [expanded,setExpanded]=useState<string[]>(["exercise","interval","dynamics","range"]);
  const toggleSection=(section:string)=>setExpanded(current=>current.includes(section)?current.filter(id=>id!==section):[...current,section]);
  const [focus,setFocus]=useState<{section:string}|null>(null);
  // Which end of a custom range is being picked, if either. One picker
  // open at a time — two note grids stacked was the cramped thing.
  const [editing,setEditing]=useState<"low"|"high"|null>(null);
  function openPanel(section:string){setExpanded(current=>current.includes(section)?current:[...current,section]);setFocus({section});setPanelOpen(true)}
  const [loaded,setLoaded]=useState(false);

  useEffect(()=>{
    try{
      const saved=JSON.parse(localStorage.getItem(preferenceKey)||"null");
      // Browser-only preferences are restored after SSR hydration.
      /* eslint-disable react-hooks/set-state-in-effect */
      if(EXERCISES.includes(saved?.exercise))setExercise(saved.exercise);
      if(toneIntervals.some(i=>i.id===saved?.patternId))setPatternId(saved.patternId);
      if(saved?.rangeId==="custom"||RANGE_PRESETS.some(r=>r.id===saved?.rangeId))setRangeId(saved.rangeId);
      const savedCustom=savedSpan(saved?.custom,LOWEST_MIDI,HIGHEST_MIDI);if(savedCustom)setCustom(savedCustom);
      if(typeof saved?.newLines==="boolean")setNewLines(saved.newLines);
      if(DYNAMIC_SHAPES.some(d=>d.id===saved?.dynamics))setDynamics(saved.dynamics);
      // A link can ask for a setup (Nov 25): the Recipe book opens Soft playing on pp, Tapering on a diminuendo...
      // Read after the saved preferences so the link wins, for this visit only (Nov 26): your own setup is what
      // Long tones opens with next time, unless you change the exercise or shape yourself while here.
      const query=new URLSearchParams(window.location.search),asked=query.get("exercise"),shapeAsked=query.get("dynamics");
      if(asked||shapeAsked){
        const base={exercise:EXERCISES.includes(saved?.exercise)?saved.exercise:"held",dynamics:DYNAMIC_SHAPES.some(d=>d.id===saved?.dynamics)?saved.dynamics:"none"};
        const linked={exercise:EXERCISES.includes(asked as Exercise)?asked as Exercise:base.exercise,
          // A link is a whole setup: one that names no shape plays as written, so Harmonics after Soft playing isn't pp.
          dynamics:DYNAMIC_SHAPES.some(d=>d.id===shapeAsked)?shapeAsked as DynamicShapeId:"none"};
        linkSetup.current={...linked,base};
        setExercise(linked.exercise);setDynamics(linked.dynamics);
      }
      /* eslint-enable react-hooks/set-state-in-effect */
    }catch{/* Invalid browser preferences fall back to the defaults. */}
    setLoaded(true);
  },[]);
  useEffect(()=>{
    if(!loaded)return;
    // While a link's setup is untouched, keep saving your own exercise and shape underneath it.
    const link=linkSetup.current;
    if(link&&(link.exercise!==exercise||link.dynamics!==dynamics))linkSetup.current=null;
    const kept=linkSetup.current?linkSetup.current.base:{exercise,dynamics};
    try{localStorage.setItem(preferenceKey,JSON.stringify({exercise:kept.exercise,patternId,rangeId,custom,newLines,dynamics:kept.dynamics}))}catch{/* Storage may be disabled. */}
  },[exercise,patternId,rangeId,custom,newLines,dynamics,loaded]);

  const held=exercise==="held",octaves=exercise==="octaves",harmonics=exercise==="harmonics",bends=exercise==="bends";
  const preset=RANGE_PRESETS.find(r=>r.id===rangeId);
  // Whichever way the two custom pickers were dragged, low is the low one.
  const span:ToneSpan=preset?{low:preset.low,high:preset.high}
    :{low:Math.min(custom.low,custom.high),high:Math.max(custom.low,custom.high)};
  // Memoised: the close-up re-engraves whenever its pattern object changes.
  const pattern=useMemo(()=>({...(octaves?octavePattern:harmonics?harmonicPattern:bends?bendPattern:patternById(patternId)),dynamics}),[octaves,harmonics,bends,patternId,dynamics]);
  const shape=dynamicShape(dynamics);
  
  const englishTitle=held?"Held notes":octaves?"Octave slurs":harmonics?"Harmonics":bends?"Pitch bends":"De la sonorit\u00e9";
  const title=held?(zh?"长音":"Held notes"):octaves?(zh?"八度连音":"Octave slurs"):harmonics?(zh?"泛音":"Harmonics"):bends?(zh?"弯音":"Pitch bends"):(zh?"音色练习":"De la sonorit\u00e9");

  // Scrolling has to wait for the panel to be placed (see ReaderPopover's
  // layout effect), so this runs a frame later rather than on click.
  useEffect(()=>{
    if(!panelOpen||!focus)return;
    let group:HTMLElement|null=null;
    let timer=0;
    const frame=requestAnimationFrame(()=>{
      group=document.querySelector<HTMLElement>(`[data-tone-group="${focus.section}"]`);
      if(!group)return;
      group.scrollIntoView({block:"nearest"});
      group.dataset.justFocused="true";
      timer=window.setTimeout(()=>{if(group)delete group.dataset.justFocused},1200);
    });
    return()=>{cancelAnimationFrame(frame);clearTimeout(timer);if(group)delete group.dataset.justFocused};
  },[panelOpen,focus]);

  if(!loaded)return null;
  return <div className="scale-reader">
    <TonePracticeReader key={`practice-${held?"held":pattern.id}-${span.low}-${span.high}`}
      groups={held?heldNoteSections(span).flatMap(section=>section.notes.map(note=>({label:noteName(note.midi,false),notes:[note]}))):[...toneBlocks(pattern,"down",span).flat(),...toneBlocks(pattern,"up",span).flat()]}
      // Headings are Chinese on screen; the PDF's font can't print Chinese, so it prints the English copy. A dynamics
      // shape is only drawn on screen, so the PDF copy also carries it in words.
      printConfig={zh||dynamicsOn(dynamics)?{title:englishTitle,asset:withPrintedDynamics(held?heldNotesMusicXML(span,newLines):longToneMusicXML(pattern,span,newLines),dynamics,held)}:undefined}
      empty={<><b>{zh?"这个音域放不下这个练习":"Nothing fits this range"}</b><p>{harmonics?(zh?"泛音从 C4 到 F♯4 之间的低音开始，往上两个八度。在「长音」里选一个从那里开始、至少跨两个八度的音域。":"Harmonics start on a low note from C4 to F\u266f4 and climb two octaves. Under Tones, pick a range that starts there and reaches at least two octaves up."):octaves?(zh?"八度连音至少需要一个八度的音域，在「长音」里调宽一点。":"Octave slurs need at least an octave. Widen the range under Tones."):(zh?`${title}需要更宽的音域，在「长音」里调宽一点。`:`${title} needs a wider range. Widen it under Tones.`)}</p></>}
      pattern={pattern} zh={zh} unmetered lineBreak={{value:newLines,onChange:setNewLines}}
      config={{
        title,
        composer:"",
        asset:held?heldNotesMusicXML(span,newLines,zh):longToneMusicXML(pattern,span,newLines,zh),
        id:`long-tones-${held?"held":pattern.id}-${span.low}-${span.high}`,
        backHref:"/flute-studio/exercises",
        defaultTempo:60,
      }}
      toolbar={<div className="scale-book__chapter-inline">
        {/* Both crumbs open Customize on the group that controls them —
            the title picks the exercise, the interval picks the spacing.
            Only the CURRENT interval is shown: four buttons above the
            music was a settings panel that had escaped its panel. */}
        <button type="button" className="scale-book__crumb" onClick={()=>openPanel("exercise")}>{title}</button>
        <span aria-hidden="true">·</span>
        {held||octaves||harmonics||bends
          ?<button type="button" className="scale-book__crumb" onClick={()=>openPanel("range")}>{noteName(span.low,false)}{zh?" 至 ":" to "}{noteName(span.high,false)}</button>
          :<button type="button" className="scale-book__crumb" onClick={()=>openPanel("interval")}>{zh?pattern.zhLabel:pattern.label}</button>}
        {shape.short&&<><span aria-hidden="true">·</span><button type="button" className="scale-book__crumb" onClick={()=>openPanel("dynamics")}>{dynamics==="random"?(zh?"随机力度":"random dynamics"):shape.short}</button></>}
      </div>}
      settings={()=><>
      <ReaderPopover open={panelOpen} onOpenChange={setPanelOpen} label={zh?"自定义长音练习":"Customize your long tone exercise"} trigger={<><SpectrumDef id="tone-spectrum"/><PracticeIcon name="settings" gradient="tone-spectrum"/><span className="scale-book__scales-label">{zh?"长音":"Tones"}</span></>} className="tool has-tip scale-book__scales-trigger">
        <div className="scale-book__panel-body">
          <div data-tone-group="exercise" className="scale-book__section">
          <button type="button" className="scale-book__section-summary" aria-expanded={expanded.includes("exercise")} onClick={()=>toggleSection("exercise")}><span className="scale-book__disclosure" aria-hidden="true">▸</span>{zh?"练习":"Exercise"}</button>
          <div className="scale-book__section-body" hidden={!expanded.includes("exercise")}>
          <div className="scale-book__ranges" role="group" aria-label={zh?"练习":"Exercise"}>
            <button type="button" className={held?"scale-book__chip selected":"scale-book__chip"} aria-pressed={held} onClick={()=>setExercise("held")}>{zh?"长音":"Held notes"}</button>
            <button type="button" className={exercise==="sonorite"?"scale-book__chip selected":"scale-book__chip"} aria-pressed={exercise==="sonorite"} onClick={()=>setExercise("sonorite")}>{zh?"音色练习":"De la sonorit\u00e9"}</button>
            <button type="button" className={octaves?"scale-book__chip selected":"scale-book__chip"} aria-pressed={octaves} onClick={()=>setExercise("octaves")}>{zh?"八度连音":"Octave slurs"}</button>
            <button type="button" className={harmonics?"scale-book__chip selected":"scale-book__chip"} aria-pressed={harmonics} onClick={()=>setExercise("harmonics")}>{zh?"泛音":"Harmonics"}</button>
            <button type="button" className={bends?"scale-book__chip selected":"scale-book__chip"} aria-pressed={bends} onClick={()=>setExercise("bends")}>{zh?"弯音":"Pitch bends"}</button>
          </div>
          </div></div>
          {!held&&!octaves&&!harmonics&&!bends&&<div data-tone-group="interval" className="scale-book__section">
            <button type="button" className="scale-book__section-summary" aria-expanded={expanded.includes("interval")} onClick={()=>toggleSection("interval")}><span className="scale-book__disclosure" aria-hidden="true">▸</span>{zh?"音程":"Interval"}</button>
          <div className="scale-book__section-body" hidden={!expanded.includes("interval")}>
            <div className="scale-book__ranges" role="group" aria-label={zh?"音程":"Interval"}>
              {toneIntervals.map(option=><button type="button" key={option.id} className={option.id===patternId?"scale-book__chip selected":"scale-book__chip"} aria-pressed={option.id===patternId} onClick={()=>setPatternId(option.id)}>{zh?option.zh:option.label}</button>)}
            </div>
          </div></div>}
          <div data-tone-group="dynamics" className="scale-book__section">
            <button type="button" className="scale-book__section-summary" aria-expanded={expanded.includes("dynamics")} onClick={()=>toggleSection("dynamics")}><span className="scale-book__disclosure" aria-hidden="true">▸</span>{zh?"力度":"Dynamics"}</button>
          <div className="scale-book__section-body" hidden={!expanded.includes("dynamics")}>
            <div className="scale-book__ranges" role="group" aria-label={zh?"力度":"Dynamics"}>
              {/* Dec 2: the shapes show as notation only (pp < ff), no words; As written and Random keep theirs. */}
              {DYNAMIC_SHAPES.map(option=><button type="button" key={option.id} className={`${option.id===dynamics?"scale-book__chip selected":"scale-book__chip"}${option.parts.length?" tone-dynamic-chip":""}`} aria-pressed={option.id===dynamics} aria-label={zh?option.zh:option.label} onClick={()=>setDynamics(option.id)}>{option.parts.length?<DynamicShapeGlyph parts={option.parts}/>:(zh?option.zh:option.label)}</button>)}
            </div>
            {dynamics==="random"&&<button type="button" className="text-action tone-dynamics-shuffle" onClick={reshuffleDynamics}>{zh?"重新洗牌":"Shuffle"}</button>}
          </div></div>
          <div data-tone-group="range" className="scale-book__section">
          <button type="button" className="scale-book__section-summary" aria-expanded={expanded.includes("range")} onClick={()=>toggleSection("range")}><span className="scale-book__disclosure" aria-hidden="true">▸</span>{zh?"音域":"Range"}</button>
          <div className="scale-book__section-body" hidden={!expanded.includes("range")}>
          <div className="scale-book__ranges" role="group" aria-label={zh?"音域":"Range"}>
            {RANGE_PRESETS.map(option=><button type="button" key={option.id} className={rangeId===option.id?"scale-book__chip selected":"scale-book__chip"} aria-pressed={rangeId===option.id} onClick={()=>setRangeId(option.id)}>{zh?option.zh:option.label}</button>)}
            <button type="button" className={rangeId==="custom"?"scale-book__chip selected":"scale-book__chip"} aria-pressed={rangeId==="custom"} onClick={()=>setRangeId("custom")}>{zh?"自定义":"Custom"}</button>
          </div>
          {/* A note is chosen by name, not by dragging a slider through 40
              semitones and reading off where it stopped. */}
          {rangeId==="custom"&&<div className="scale-book__note-pickers">
            {([["low",zh?"最低音":"Lowest"],["high",zh?"最高音":"Highest"]] as ["low"|"high",string][]).map(([edge,label])=>{
              const value=custom[edge],isOpen=editing===edge;
              const choose=(midi:number)=>setCustom(current=>({...current,[edge]:Math.max(LOWEST_MIDI,Math.min(HIGHEST_MIDI,midi))}));
              return <div key={edge} className="scale-book__note-picker">
                <button type="button" className="scale-book__note-current" aria-expanded={isOpen} onClick={()=>setEditing(isOpen?null:edge)}>
                  <span>{label}</span><b>{noteName(value,false)}</b>
                </button>
                {isOpen&&<div className="scale-book__note-grid-wrap">
                  <label className="scale-book__octave">
                    <span>{zh?"八度":"Octave"}</span>
                    <select value={octaveOf(value)} onChange={e=>choose(midiFor(+e.target.value,pitchClassOf(value)))}>
                      {OCTAVES.map(octave=><option key={octave} value={octave}>{octave}</option>)}
                    </select>
                  </label>
                  <div className="scale-book__note-grid" role="group" aria-label={label}>
                    {PITCH_CLASSES.map(({pc,label:name})=>{
                      const midi=midiFor(octaveOf(value),pc);
                      const reachable=midi>=LOWEST_MIDI&&midi<=HIGHEST_MIDI;
                      return <button type="button" key={pc} disabled={!reachable}
                        className={pc===pitchClassOf(value)?"scale-book__chip selected":"scale-book__chip"}
                        aria-pressed={pc===pitchClassOf(value)}
                        onClick={()=>{choose(midi);setEditing(null)}}>{name}</button>;
                    })}
                  </div>
                </div>}
              </div>;
            })}
          </div>}
          </div></div>

        </div>
      </ReaderPopover>
      </>}/>
  </div>;
}
