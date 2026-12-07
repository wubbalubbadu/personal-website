/**
 * The one-page warm-up (Dec 3): every music step of a made warm-up engraved as one score, each section on a new line
 * under a bold title, a double bar between sections, so you play down the page instead of opening eight pages.
 * Line breaks inside a section are kept (each scale starts its own line); page breaks are dropped.
 * Long tones and scales are generated; melodies and book exercises are their own files, cut to their opening bars.
 */
import {makeWarmUp,type WarmUpFocus,type WarmUpPlan,type WarmUpRegister,type WarmUpStep} from "./warmUp";
import {articulationPresetSelection} from "../components/notePatterns";
import {heldNotesMusicXML,longToneMusicXML,octavePattern,harmonicPattern,patternById,RANGE_PRESETS} from "../exercises/long-tones/long-tone-score";
import {majorKeys,scaleBookMusicXML,type ScaleTypeId} from "../exercises/scales/scale-score";

export type WarmUpSection={label:string;xml:string;bars?:number};

const escape=(text:string)=>text.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");

/** Joins sections into one single-staff score. Each keeps its own first-bar attributes (divisions, key, time). */
export function mergeSections(sections:WarmUpSection[]):string{
  let number=0;
  const body=sections.map((section,index)=>{
    const part=section.xml.match(/<part id="[^"]*">([\s\S]*?)<\/part>/)?.[1]??"";
    let measures:string[]=[...(part.match(/<measure\b[\s\S]*?<\/measure>/g)??[])];
    if(section.bars)measures=measures.slice(0,section.bars);
    const last=index===sections.length-1;
    return measures.map((measure,i)=>{
      let m=measure.replace(/<print\b[^>]*new-page[^>]*\/>/g,"").replace(/<print\b[^>]*>[\s\S]*?<\/print>/g,"")
        .replace(/<measure\b([^>]*?)number="[^"]*"/,(_,before)=>`<measure${before}number="${++number}"`);
      if(i===0){
        if(!/<clef>/.test(m))m=m.replace(/<\/attributes>/,"<clef><sign>G</sign><line>2</line></clef></attributes>");
        const title=section.label?`<direction placement="above"><direction-type><words font-weight="bold" font-size="12">${escape(section.label)}</words></direction-type></direction>`:"";
        m=m.replace(/(<measure[^>]*>)/,`$1${index>0&&!/new-system/.test(m)?'<print new-system="yes"/>':""}${title}`);
      }
      if(i===measures.length-1){
        m=m.replace(/<barline location="right">[\s\S]*?<\/barline>/g,"")
          .replace(/<\/measure>$/,`<barline location="right"><bar-style>${last?"light-heavy":"light-light"}</bar-style></barline></measure>`);
      }
      return m;
    }).join("");
  }).join("");
  return `<?xml version="1.0" encoding="utf-8"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Flute</part-name></score-part></part-list><part id="P1">${body}</part></score-partwise>`;
}

const STANDARD=RANGE_PRESETS[0];
/** Dec 7: the survey's "which part of the flute". Low is low C up to the G above the staff; high is the D in the
 *  staff to high C. Scales follow: one octave from a low tonic, or a custom span up top. */
const LONG_SPANS:Record<WarmUpRegister,{low:number;high:number}>={whole:{low:STANDARD.low,high:STANDARD.high},low:{low:60,high:79},high:{low:74,high:96}};
const SCALE_SPANS={low:{low:60,high:79},high:{low:72,high:96}};
function longToneXml(id:string,zh:boolean,register:WarmUpRegister="whole"){
  const span=LONG_SPANS[register];
  if(id==="held")return heldNotesMusicXML(span,false,zh);
  const pattern=id==="octaves"?octavePattern:id==="harmonics"?harmonicPattern:patternById("");
  return longToneMusicXML(pattern,span,false,zh);
}

/** Every section of one warm-up, fetching the melody and book files it needs. Breathing has no music: it is left out. */
export async function warmUpSections(focus:WarmUpPlan|WarmUpFocus,seed:number,zh:boolean,load:(path:string)=>Promise<string>=path=>fetch(path).then(r=>{if(!r.ok)throw new Error(path);return r.text()})):Promise<{steps:WarmUpStep[];sections:WarmUpSection[]}>{
  const steps=makeWarmUp(focus,seed);
  const register:WarmUpRegister=typeof focus==="string"?"whole":focus.register;
  // An articulation focus tongues and slurs the scales in a different pattern each, as Scale Studio's Customize can.
  const articulations=typeof focus!=="string"&&focus.areas.includes("articulation")?(["slur2Tongue2","tongue2Slur2","slur2Tongue1","tongue1Slur3","slur3Tongue1"] as const).map(articulationPresetSelection):undefined;
  const sections:WarmUpSection[]=[];
  const title=(step:WarmUpStep)=>zh?step.zhTitle:step.title;
  // Scales and arpeggios sit together as one section, each with its own name over its first bar.
  const keyed=steps.filter(step=>step.source&&"key" in step.source);
  for(const step of steps){
    const source=step.source;if(!source)continue;
    // The generated heading ("First octave") is dropped: the section title says what it is.
    if("long" in source)sections.push({label:title(step),xml:longToneXml(source.long,zh,register).replace(/<direction placement="above"><direction-type><words[^>]*>[^<]*<\/words><\/direction-type><\/direction>/g,""),bars:4});
    else if("key" in source){
      if(step!==keyed[0])continue;
      const blocks=keyed.map(s=>{const src=s.source as {key:string;type:string;form:"scale"|"arpeggio"};return {key:majorKeys.find(k=>k.id===src.key)!,type:src.type as ScaleTypeId,form:src.form,label:escape(title(s))}});
      const xml=register==="whole"?scaleBookMusicXML(blocks,"two",true,articulations):register==="low"?scaleBookMusicXML(blocks,"one",true,articulations):scaleBookMusicXML(blocks,"custom",true,articulations,"even","none","tonic",SCALE_SPANS.high);
      sections.push({label:"",xml});
    }
    else sections.push({label:title(step),xml:await load(source.score),bars:8});
  }
  return {steps,sections};
}
