"use client";
import {ToolbarTempo} from "./ToolbarTempo";
import CountInPulse from './CountInPulse';
import {connectsSlur} from "./playbackArticulation";
import PracticeClockButton from "../PracticeClockButton";
import {liftCollidingSlurs} from "./slurClearance";

import Link from "next/link";
import {voiceEnvelope} from "./voiceEnvelope";
import type {DynamicPoint} from "./dynamicEnvelope";
import {normalizeMeasureRests} from "./measureRests";
import {readAccompaniment,type AccompanimentNote} from "./accompaniment";
import {loadPiano,sampledPianoNote} from "./sampledPiano";
import {droneSamplesIfReady,droneVoice} from "./sampledDrone";
import {droneEvents,droneCountIn,droneChangesOf,type DroneChange} from "./smartDrone";
import {solfege,placeNoteLabels,labelCrowding,addReminderAccidentals} from "./scoreLabels";
import {refineDirectionWords} from "./directionWords";
import {tightenAccidentals} from "./accidentalSpacing";
import PracticeRecorder from "../PracticeRecorder";
import {ReaderPopover} from "./ReaderPopover";
import {PassageGuide} from "./PassageGuide";
import type {PassageRhythm} from "./RhythmTap";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {AnnotationLayer} from "./AnnotationLayer";
import { createPortal } from "react-dom";
import type { MusicSheetCalculator, OpenSheetMusicDisplay as OSMDType } from "opensheetmusicdisplay";
import { useLanguage } from "../i18n/LanguageContext";
import { useRecents } from "../lib/storage";
import { storedReadable } from "../lib/storeGuard";
import {readAids,saveAids,type AidsKind,type ReadingAids} from "../lib/readingAids";
import { deriveScoreEvents, resolveKeyAccidentals } from "./deriveScoreEvents";
import type { ComposerInfo } from "../../../content/music-library";
import { composerFacts } from "../lib/composerFacts";
import {readScoreFacts,keySignatureFromFifths,keySignatureFromNotes,timeSignatureText,metronomeText,performanceTermText,directionStyle,directionRuns,tuckMetronomeMarks,printedTempoAnchor,hideStackedMetronomeMarks,alignDynamicLines,clearRehearsalMarks,spaceMetronomeMarks,METRONOME_TUCK_SHIFT,type ScoreFacts} from "./scoreTheory";
import {measureBeatOffsets,meterGrid} from "./rhythmGrid";
import {installGhostNoteFix} from "../lib/ghostNoteFix";
import {installReminderAccidentalFix,setReminderAccidentals} from "../lib/reminderAccidentalFix";
import {installRowBalance,setRowBalance} from "../lib/rowBalance";
import {installCourtesyKeyFix,setCourtesyKeys} from "../lib/courtesyKeyFix";
import {scheduledTempoAt,type TempoPoint} from "../lib/scoreTempo";
import {pieceScales} from "./practiceExcerpt";
import {usePracticeAudio,pitchFrequency,bookClick,bookTick} from "../PracticeAudio";
import {PracticeIcon} from "./PracticeIcon";
import {PhoneMore} from "./PhoneMore";
import {FluteDiagramMini} from "./FluteDiagram";
import {fingeringsForMidi, midiForPitch} from "../../../content/fingerings/flute";
import {StatusButton} from "./StatusButton";
import {measureStops,cursorAt,type CursorBeat} from "./playbackCursor";
import {useScoreFollow,ResumeFollowingPill,type FollowSystem} from "./useScoreFollow";
import {readKey,planFor,transposeXml,movePitchName,keyName,transposedKey,moveName,FLUTE_LOW,FLUTE_HIGH,B_FOOT_LOW,type KeySig,type Transposition,type TransposePlan} from "../lib/transpose";
import {SubdivisionIcon} from "./SubdivisionIcon";
import {TEMPO_MIN,TEMPO_MAX,liveTempo as typedTempo,LIVE_TEMPO_DELAY,type TempoSection} from "../lib/scoreTempo";
import {hasTouchScreen} from "../lib/pencilMode";
import {TempoPill} from "./TempoPill";
import {recordTempo,PLAYED_ENOUGH} from "../lib/tempoHistory";
import {TempoTrendSection} from "./TempoTrend";
import {TempoLadderSetup,TempoLadderCard,type LadderOptions} from "./TempoLadder";
import {CloseButton} from "./CloseButton";
import {RepPill} from "./RepPill";
import BackChevron from "./BackChevron";
import {DownloadIcon,PlusIcon,CheckIcon,ChevronIcon} from "./HeaderIcons";
import AccountMenu from "../AccountMenu";
import {onDroneMode,readDroneMode,saveDroneMode} from "../lib/droneMode";
import {notationScale,pageOffsets,pageAt,stablePageHeight,tabletReader,initialReaderLayout} from "./readerLayout";
import {addBit,removeBit,moveBit,bitId,useTrickyBits} from "../lib/trickyBits";
import {useRouter} from "next/navigation";
import "../reader-workspace.css";
import {announcePractising,rememberLeftOff} from "../lib/readerActivity";
import type { ArticulationMode } from "./notePatterns";



/**
 * pitches/events/measureStarts are optional: omit them and ScoreViewer
 * derives the note sequence itself from the loaded score (see
 * deriveScoreEvents.ts) instead of needing it hand-transcribed. Pass them
 * explicitly only if a piece needs the sequence overridden (e.g. a solo
 * line pulled out of a multi-voice/chord XML the auto-derivation doesn't
 * handle yet).
 */
export type ScoreViewerConfig={title:string;composer:string;
  /** What tapping the composer's name shows: a short bio and a line about this piece. */
  story?:{composer?:ComposerInfo;/** The composer as the card heads it, with the Chinese name in Chinese; else the plain name. */name?:string;year?:number;about?:string;tempoHint?:string};
  asset:string;id:string;backHref:string;backLabel?:string;/** Bars (measure positions) to have selected when the piece opens, e.g. from a saved Tricky bit. */initialBars?:{from:number;to:number};/** Open the close-up on those bars too, ready to practise. */initialCloseup?:boolean;/** The Tricky bit being edited: the next bar selection saved with the bookmark moves it instead of adding a new one. */changeBit?:string;/** Short visible name beside the back arrow on a phone (a book piece's composer, "Köhler"). */backName?:string;practiceGuide?:boolean;
  /** Which list entry the list button changes, when not this score's own id (a book's numbers share the book's). */
  accompaniment?:{asset:string;readingPartId:string;kind:"piano"|"chords"};smartDrone?:DroneChange[];/** The reader can move the whole piece into another key (View > Key). Library pieces only: exercises build their own keys. */transposable?:boolean;smartDroneCountInBeats?:number;hideRehearsalMarks?:boolean;sempreStaccatoFromMeasure?:number;pulsePerMeasure?:boolean;listId?:string;/** false when the page tracks its own tempos (Scale Studio): skip the reader's per-score tempo memory. */rememberTempo?:boolean;/** The tempo-history key for playback on this page (lib/tempoHistory.ts); default piece:<id>. An excerpt passage passes its RepPill key so both land on one line. */tempoHistoryKey?:string;/** No Want-to-learn button in the top bar: a collection that keeps it on its own list page instead (Cookie's scale routine). */hideListStatus?:boolean;/** No courtesy key or time signature at the end of a line (lib/courtesyKeyFix.js): melodies, where every key starts a line. */noCourtesyKeys?:boolean;/** Share the bars of each key evenly between its rows (lib/rowBalance.js), so none is left alone on the last one: melodies. */balanceRows?:boolean;/** Stretch the last line across the page like the others (melodies: every line is one key, Nov 23). */stretchLastLine?:boolean;pdfPath?:string;defaultTempo?:number;pitches?:(string|null)[];events?:{p:string|null;d:number;tied?:boolean;articulation?:ArticulationMode;slurContinuation?:boolean;level?:number;dynamics?:DynamicPoint[];accent?:boolean;trill?:string}[];measureStarts?:number[];subtitle?:string;tempoHint?:string;displayPitches?:(string|null)[];noteKeySignatures?:string[][];syllables?:(string|null)[]};
/**
 * Fingerings come from content/fingerings/flute.ts, the same data the
 * fingering chart and the practice dock read. The two tables that used to
 * live here had real errors — D missing its E♭ lever, E♭ given G's
 * fingering, four "third octave" entries that were copies of first-octave
 * ones — which is what happens when one screen keeps its own copy.
 */
/** Beat sticks: off, one per beat ("bars", the saved name since October), or one per beat plus a thinner one on every
 *  eighth in between (Nov 20, TODO "Rhythm sticks option"). */
type RhythmMode = "off"|"bars"|"eighths";
type NoteDisplay = "off"|"names"|"solfege";
/**
 * Splits each exercise across systems evenly, measured in NOTES.
 *
 * Every exercise starts with <print new-system="yes"/>. Balancing by
 * measure count does not work here: a measure of eight sixteenths and the
 * measure holding a single whole note both count as one, so an "even"
 * three-and-three split still leaves a line with five notes in it to be
 * justified across the full page. What a line can actually hold is a
 * number of notes, so that is the unit used for both the capacity and the
 * split.
 */
/**
 * VexFlow charges every note for the articulation marks hanging off it:
 * Articulation.format does `state.left_shift += width/2; state.right_shift
 * += width/2`, so a staccato dot makes its note ~9px wider on the staff.
 * In Scale Studio that is very visible — switching a scale from plain
 * tongued to staccato took a line from 29 notes down to 15, and the whole
 * book reflowed. It is also not what an engraver does: a staccato dot or a
 * tenuto line is centred under the notehead and claims no horizontal room
 * of its own; only the vertical stacking (which setTextLine handles, and
 * which we leave alone) is real.
 *
 * Patched through an instance rather than an import because OSMD bundles
 * its own private copy of VexFlow and does not re-export it. The flag keeps
 * it to the unmetered exercise books — repertoire keeps whatever spacing
 * VexFlow has always given it.
 */
type ReaderTuplet={notes:{beam?:unknown;getStemDirection:()=>number;getStemExtents:()=>{topY:number;baseY:number}}[];location:number;options:{bracketed?:boolean;y_offset?:number};bracketed?:boolean;getNestedTupletCount:()=>number;getYPosition:()=>number;draw:()=>void};
const patchedTuplets=new WeakSet<object>();
function patchTupletPlacement(osmd:OSMDType){
  let changed=false;
  // Bars folded into a multi-bar rest have no graphical measure: their slots are empty.
  for(const row of osmd.GraphicSheet?.MeasureList??[])for(const measure of row??[]){
    const values=(measure as unknown as {vftuplets?:ReaderTuplet[]}|undefined)?.vftuplets??[];
    for(const tuplet of Object.values(values).flat()){
      const prototype=Object.getPrototypeOf(tuplet) as ReaderTuplet;
      if(patchedTuplets.has(prototype))continue;
      const original=prototype.getYPosition;
      if(!original)continue;
      // A beamed tuplet shows its number only, as engravers do: the beam already groups the notes, and brackets on
      // top (Maggio's 6 with a 3 inside) crossed each other and the words above. Unbeamed tuplets keep the bracket.
      const draw=prototype.draw;
      prototype.draw=function(this:ReaderTuplet){
        if(this.notes.length&&this.notes.every(n=>n.beam)){this.bracketed=false;this.options.bracketed=false}
        return draw.call(this);
      };
      prototype.getYPosition=function(this:ReaderTuplet){
        if(this.location===-1&&!this.options.bracketed&&this.notes.every(n=>n.beam&&n.getStemDirection()===-1)){
          return Math.max(...this.notes.map(n=>n.getStemExtents().topY))+12+this.getNestedTupletCount()*15+(this.options.y_offset??0);
        }
        return original.call(this);
      };
      patchedTuplets.add(prototype);changed=true;
    }
  }
  return changed;
}

/**
 * Stems reach the middle line. Engravers lengthen the stem of a note on
 * ledger lines until its tip reaches the staff's middle line, so a run up
 * at a high B keeps its beams near the staff instead of floating an octave
 * above it (Arnold's Fantasy from B on). VexFlow gives every stem the same
 * 3.5 spaces. Beams are placed from the stem tips, so they follow.
 *
 * VexFlow counts staff positions in lines: 1 is the bottom line, 3 the
 * middle, 5 the top, 0.5 per step, 10px per line. Patched on the prototype
 * of a note from the first engrave, since OSMD's VexFlow is private.
 */
type ReaderStaveNote={getStemExtension:()=>number;getStemDirection:()=>number;getKeyProps?:()=>{line:number}[];stem_extension_override?:number|null;stemExtensionOverride?:number|null;isRest?:()=>boolean};
const patchedStemNotes=new WeakSet<object>();
function patchStemLengths(osmd:OSMDType){
  let changed=false;
  const measures=(osmd.GraphicSheet?.MeasureList??[]) as {vfVoices?:Record<string,{tickables?:object[]}>}[][];
  for(const row of measures)for(const measure of row??[])for(const voice of Object.values(measure?.vfVoices??{}))for(const tickable of voice?.tickables??[]){
    const prototype=Object.getPrototypeOf(tickable) as ReaderStaveNote;
    if(patchedStemNotes.has(prototype)||typeof prototype.getStemExtension!=="function"||typeof prototype.getKeyProps!=="function")continue;
    const original=prototype.getStemExtension;
    prototype.getStemExtension=function(this:ReaderStaveNote){
      const base=original.call(this);
      if(this.stem_extension_override!=null||this.stemExtensionOverride!=null||this.isRest?.())return base;
      const lines=this.getKeyProps?.().map(key=>key.line)??[];
      if(!lines.length)return base;
      const STEM=3.5,MIDDLE=3;
      // Down stems run from the lowest note down; up stems from the highest up.
      const short=this.getStemDirection()===-1?Math.min(...lines)-STEM-base/10-MIDDLE:MIDDLE-(Math.max(...lines)+STEM+base/10);
      return short>0?base+short*10:base;
    };
    patchedStemNotes.add(prototype);changed=true;
  }
  return changed;
}

let suppressArticulationSpacing=false;
let articulationSpacingPatched=false;
type ArticulationModifier={getCategory?:()=>string;constructor:{format?:(articulations:unknown,state:{left_shift:number;right_shift:number})=>boolean}};
function patchArticulationSpacing(osmd:OSMDType){
  if(articulationSpacingPatched)return;
  const measures=(osmd.GraphicSheet?.MeasureList??[]) as {vfVoices?:Record<string,{tickables?:{modifiers?:ArticulationModifier[]}[]}>}[][];
  for(const row of measures)for(const measure of row??[])for(const voice of Object.values(measure?.vfVoices??{}))for(const tickable of voice?.tickables??[])for(const modifier of tickable?.modifiers??[]){
    if(modifier.getCategory?.()!=="articulations")continue;
    const original=modifier.constructor.format;
    if(!original)return;
    modifier.constructor.format=(articulations,state)=>{
      const left=state.left_shift,right=state.right_shift;
      const handled=original(articulations,state);
      // A fermata keeps its room (VexFlow files it under articulations, type "a@a"/"a@u"): taking it away
      // squeezed a held last note into the repeat sign after it (Long Tones, the nine-note groups).
      const fermata=(articulations as {type?:string}[]|undefined)?.some?.(a=>/^a@/.test(a.type??""));
      if(suppressArticulationSpacing&&!fermata){state.left_shift=left;state.right_shift=right}
      return handled;
    };
    articulationSpacingPatched=true;
    return;
  }
}

/**
 * Ties are drawn by VexFlow's StaveTie, which bends every tie by the same
 * fixed amount (control points 8 and 12 units) whatever its length, using two
 * quadratic curves. Short ties between close notes came out as pointy "^"
 * hats and long ones as heavy crescents, which is not how ties are engraved.
 *
 * This redraws the same outline as two cubic curves whose height follows the
 * tie's length (about a fifth of it, 2.4 to 7 units, where a staff space is
 * 10) and a middle 2 to 2.5 units thick (VexFlow's own was 2), so a tie reads as a
 * shallow, round arc at any length. Position, direction and grouping are
 * VexFlow's own; only the shape changes. Patched once through a live tie,
 * like patchArticulationSpacing, since OSMD keeps its VexFlow private.
 */
let tieShapePatched=false;
type TieDrawArgs={first_x_px:number;last_x_px:number;first_ys:number[];last_ys:number[];direction:number};
type StaveTieLike={context:{openGroup:(kind:string,id:string)=>unknown;beginPath:()=>void;moveTo:(x:number,y:number)=>void;bezierCurveTo:(a:number,b:number,c:number,d:number,e:number,f:number)=>void;closePath:()=>void;fill:()=>void;closeGroup:()=>void};render_options:{first_x_shift:number;last_x_shift:number;y_shift:number};first_indices:number[];last_indices:number[];first_note?:{getAttribute:(name:string)=>string};setAttribute:(name:string,value:unknown)=>void};
function patchTieShape(osmd:OSMDType){
  if(tieShapePatched)return false;
  const measures=(osmd.GraphicSheet?.MeasureList??[]) as {vfTies?:object[]}[][];
  const tie=measures.flatMap(row=>row??[]).find(measure=>measure?.vfTies?.length)?.vfTies?.[0];
  if(!tie)return false;
  const proto=Object.getPrototypeOf(tie) as {renderTie?:(this:StaveTieLike,args:TieDrawArgs)=>void};
  if(typeof proto.renderTie!=="function")return false;
  proto.renderTie=function(this:StaveTieLike,args:TieDrawArgs){
    const ctx=this.context,dir=args.direction,{first_x_shift,last_x_shift,y_shift}=this.render_options;
    for(let i=0;i<this.first_indices.length;++i){
      const x0=args.first_x_px+first_x_shift,x1=args.last_x_px+last_x_shift,y0=args.first_ys[this.first_indices[i]]+y_shift*dir,y1=args.last_ys[this.last_indices[i]]+y_shift*dir;
      if(!Number.isFinite(y0)||!Number.isFinite(y1))continue;
      const width=Math.abs(x1-x0),height=Math.min(7,Math.max(2.4,width*.2)),thickness=Math.min(2.5,Math.max(2,width*.045));
      // A cubic's apex sits at 3/4 of its control offset.
      const reach=(x1-x0)*.28,outer=height/.75*dir,inner=(height+thickness)/.75*dir;
      this.setAttribute("el",ctx.openGroup("stavetie",`${this.first_note?.getAttribute("id")}-tie`));
      ctx.beginPath();ctx.moveTo(x0,y0);
      ctx.bezierCurveTo(x0+reach,y0+outer,x1-reach,y1+outer,x1,y1);
      ctx.bezierCurveTo(x1-reach,y1+inner,x0+reach,y0+inner,x0,y0);
      ctx.closePath();ctx.fill();ctx.closeGroup();
    }
  };
  tieShapePatched=true;
  return true;
}

function balanceSystemBreaks(xml:string,noteCapacity:number){
  const marker='<print new-system="yes"/>';
  // xml can arrive undefined while a piece is still loading (seen as a console TypeError, Nov 16).
  if(!xml||noteCapacity<1||!xml.includes(marker))return xml;
  const chunks=xml.split(/(?=<measure )/);
  const blocks:number[][]=[];
  chunks.forEach((chunk,index)=>{
    if(!chunk.startsWith("<measure "))return;
    if(chunk.includes(marker)||!blocks.length)blocks.push([index]);
    else blocks[blocks.length-1].push(index);
  });
  for(const block of blocks){
    const counts=block.map(index=>(chunks[index].match(/<note/g)||[]).length);
    const total=counts.reduce((sum,count)=>sum+count,0);
    if(total<=noteCapacity)continue;
    const cumulative:number[]=[];
    counts.reduce((running,count)=>{cumulative.push(running+count);return running+count},0);
    const cut=(lines:number)=>{
      const positions:number[]=[];
      for(let line=1;line<lines;line++){
        const goal=(total*line)/lines;
        let best=line,bestDistance=Infinity;
        for(let position=line;position<=block.length-(lines-line);position++){
          const distance=Math.abs(cumulative[position-1]-goal);
          if(distance<bestDistance){bestDistance=distance;best=position}
        }
        positions.push(best);
      }
      return positions;
    };
    // Start from the fewest lines that could hold it and add one whenever
    // the best split still overfills a line.
    // Never more lines than bars: one bar per line is as far as splitting goes (a block of two long 9-note groups
    // asked for three lines and cut past its last bar, Nov 25).
    let lines=Math.min(block.length,Math.ceil(total/noteCapacity)),positions=cut(lines);
    while(lines<block.length){
      const bounds=[0,...positions,block.length];
      const overfull=bounds.slice(1).some((end,index)=>{
        const from=bounds[index];
        return cumulative[end-1]-(from?cumulative[from-1]:0)>noteCapacity;
      });
      if(!overfull)break;
      positions=cut(++lines);
    }
    for(const position of positions){
      const index=block[position];
      if(!chunks[index].includes(marker))chunks[index]=chunks[index].replace(/(<measure[^>]*>)/,`$1${marker}`);
    }
  }
  return chunks.join("");
}
function measureForEvent(index:number,measureStarts:number[]){let result=1;measureStarts.forEach((start,i)=>{if(start<=index)result=i+1});return result}
function clampTip(x:number,y:number,width:number,height:number,anchor:"below"|"above"){
  const pad=12;
  const maxLeft=Math.max(pad,window.innerWidth-width-pad);
  const maxTop=Math.max(pad,window.innerHeight-height-pad);
  let left=x+14;
  if(left>maxLeft)left=Math.max(pad,x-14-width);
  left=Math.min(Math.max(left,pad),maxLeft);
  let top=anchor==="above"?y-height-14:y+14;
  top=Math.min(Math.max(top,pad),maxTop);
  return {left,top};
}
/** What a host needs to place its own marks on the engraving. */
/** Slur end placement for OSMD; the arch itself is redrawn by reshapeSlurs. Shared by the reader and the PDF export. */
function applySlurRules(osmd:OSMDType){
  // Ends start a little off the notehead instead of touching it. The
  // curve itself is redrawn after engraving, in reshapeSlurs.
  osmd.EngravingRules.SlurNoteHeadYOffset=0.9;
}

/**
 * The exercise-book engraving rules, in one place so the reader and the PDF
 * export cannot drift apart: an exercise book has no bar numbers, no time
 * signature, and does not cancel the previous exercise's key with a row of
 * naturals. Returns the courtesy-signature suppressor, which has to be
 * re-applied after every load.
 */
function applyExerciseRules(osmd:OSMDType){
  osmd.setOptions({drawMeasureNumbers:false,newSystemFromXML:true});
  osmd.EngravingRules.RenderTimeSignatures=false;
  // Explicit per-exercise breaks (inserted in OnXMLRead, where the page
  // width is known) replace the global rule — the two would fight, since
  // RenderXMeasuresPerLineAkaSystem forces its own cut at a fixed measure
  // count regardless of where an exercise ends.
  osmd.EngravingRules.RenderXMeasuresPerLineAkaSystem=0;
  // Exercise books are pages of parallel lines, and a final line left at
  // natural width reads as a mistake rather than as the end of a paragraph:
  // it stops short of the margin AND, being unstretched, sits tighter than
  // every justified line above it. balanceSystemBreaks has already made the
  // last line a fair share of its block, so there is nothing to protect it
  // from. Repertoire keeps OSMD's default, where a genuinely short final
  // system should not be stretched across the page.
  osmd.EngravingRules.StretchLastSystemLine=true;
  return ()=>{
    // Independent exercises keep only the opening clef and do not cancel
    // the preceding exercise's key signature with naturals.
    osmd.GraphicSheet.MeasureList.forEach((staffMeasures,index)=>staffMeasures?.forEach(measure=>{
      if(!measure)return;
      if(index>0)measure.addClefAtBegin=()=>{};
      const addKey=measure.addKeyAtBegin.bind(measure);
      measure.addKeyAtBegin=(current,_previous,clef)=>addKey(current,current,clef);
    }));
    // Courtesy signatures use extra measures created during reflow. Scope
    // their omission to this score's synchronous layout pass.
    const sheet=osmd.GraphicSheet;
    const calculate=sheet.reCalculate.bind(sheet);
    sheet.reCalculate=(...args)=>{
      const factory=(sheet.GetCalculator.constructor as typeof MusicSheetCalculator).symbolFactory;
      const createExtra=factory.createExtraGraphicalMeasure;
      factory.createExtraGraphicalMeasure=(...params)=>{
        const extra=createExtra.apply(factory,params);
        extra.addKeyAtBegin=()=>{};
        return extra;
      };
      try{return calculate(...args)}finally{factory.createExtraGraphicalMeasure=createExtra}
    };
  };
}

/**
 * ♭ and ♯ are not in the font faces a PDF can assume are there, and they
 * come out as mojibake — "D♭ major scale" printed as "D&m major scale",
 * with the letter spacing thrown off to match.
 *
 * This only ever touches the exercise NAMES. Every accidental that belongs
 * to the music — the ones in key signatures and in front of notes — is
 * drawn by VexFlow as a path, not as text, so it converts perfectly and is
 * untouched here. Swapping the two characters for their plain-text
 * spellings is what a teacher would type anyway, and it costs nothing;
 * keeping the real glyphs would mean embedding a Unicode font in every
 * download for two characters.
 */
/**
 * Accidental signs as letters.
 *
 * The PDF is written with jsPDF's built-in Times, which is a Latin-1 font:
 * it has no glyph for ♭, ♯ or any of the double accidentals, so a heading
 * like "D♭ major" comes out as mojibake. Double accidentals go first —
 * 𝄫 is a single code point, but ♭♭ is two, and replacing ♭ first would
 * leave "bb" either way, which is what a flutist reads anyway.
 */
export function plainAccidentals(text:string){
  return text
    .replace(/𝄫/g,"bb").replace(/𝄪/g,"x")
    .replace(/♭/g,"b").replace(/♯/g,"#").replace(/♮/g,"");
}
function plainTextAccidentals(svg:SVGSVGElement){
  for(const node of svg.querySelectorAll("text")){
    const text=node.textContent;
    if(!text)continue;
    const plain=plainAccidentals(text);
    if(plain!==text)node.textContent=plain;
  }
}

/** Width the export stage is laid out at, in px. Only the ratio to
 *  PAGE_MM matters — the SVG is mapped 1:1 onto the PDF page afterwards. */
const PRINT_PAGE_WIDTH=794;
const PAGE_MM={width:210,height:297};
/** Page margin for the export, in OSMD units (≈ millimetres). */
const PRINT_MARGIN=8;
/**
 * Top margin, wider than the rest so the title and the byline have a band
 * of their own to sit in — at the default the byline landed on top of the
 * first scale.
 *
 * It goes on every page, not just the first: OSMD uses the NARROW top
 * margin on every page when it is not drawing a title itself, which is our
 * case, so PageTopMargin alone does nothing and both have to be set. An
 * even top margin throughout is normal in printed music anyway.
 *
 * Units are OSMD's, not millimetres — empirically about 1.87mm each, so 13
 * puts the first ink around 25mm down, clear of a byline whose baseline is
 * at 19mm.
 */
const PRINT_TOP_MARGIN=13;
/**
 * One staff space on paper, in millimetres — the single number that decides
 * how big the printed music is, and the reason the export ignores the
 * reader's notation-size setting entirely. Engravers quote this as a
 * rastral: 1.75mm is score size, 2.2mm is a large method book. 1.9mm sits
 * where a printed solo part normally does, which is what a handout is.
 */
const STAFF_SPACE_MM=1.9;
/** Whose studio made the handout, under the title on the first page. */
const BYLINE="Cookie Flute Studio";
/**
 * Measures a rendered staff space, in millimetres of the finished page.
 *
 * Off a notehead, because it is the one dimension that is both trivial to
 * find in the DOM and fixed by convention: a black notehead is 1.18 staff
 * spaces wide in every engraving tradition. The staff lines themselves
 * carry no class of their own, and the enclosing .staffline box grows with
 * ledger lines and high notes, so measuring that reports whatever the
 * music happens to reach rather than the staff.
 */
function staffSpaceMm(stage:HTMLElement){
  const svg=stage.querySelector<SVGSVGElement>(":scope > div > svg");
  const head=svg?.querySelector<SVGGElement>(".vf-notehead");
  const viewWidth=svg?.viewBox.baseVal.width;
  if(!svg||!head||!viewWidth)return 0;
  const spaceInViewUnits=head.getBBox().width/1.18;
  // The viewBox spans the whole page, so view units convert straight to mm.
  return spaceInViewUnits*(PAGE_MM.width/viewWidth);
}

export type OverlayVisibility={names:boolean;solfege:boolean;accidentals:boolean;tonguing:boolean;sticks:boolean;eighths?:boolean};
/** What a host needs to place its own marks on the engraving. */
export type ScoreMarksContext={root:HTMLDivElement|null;version:number;magnify:number;controls:ReaderControls};
/** Where overlay() appends while a pass is running: a fragment, so a whole pass is one DOM write, and the bar being laid out, so a later pass can redo just some bars. */
/** Colours the engraved reminder accidentals (the ones addReminderAccidentals wrote in) so they read as reminders, not as the music's own. */
export function tagReminderAccidentals(drawn:SVGGElement[],reminders:Set<number>,from:number){
  // Start clean: a tag left from an earlier engraving must not outlive the reminder it belonged to.
  for(let i=from;i<drawn.length;i++)drawn[i].querySelectorAll(".reminder-accidental").forEach(path=>path.classList.remove("reminder-accidental"));
  const found:SVGPathElement[]=[];
  reminders.forEach(index=>{
    if(index<from)return;
    const node=drawn[index],head=node?.querySelector(".vf-notehead");if(!head)return;
    const left=head.getBoundingClientRect().left;
    node.querySelectorAll<SVGPathElement>(".vf-modifiers path").forEach(path=>{const box=path.getBoundingClientRect();if(box.right<=left+2&&box.height>box.width*1.3)found.push(path)});
  });
  found.forEach(path=>path.classList.add("reminder-accidental"));
}
let overlaySink:ParentNode|null=null,overlayMeasure=0;
/**
 * A multi-bar rest (VexFlowMultiRestMeasure) draws no .vf-stavenote, but its bars still hold events (one whole rest
 * each), and the reader numbers notes by drawing order. So each folded event gets an empty stand-in note inside the
 * rest's own group, sitting on the rest sign: drawing order and event order agree again, and the cursor, bar choice
 * and playback rest on the sign for those bars. Run again after every render; a group already filled is skipped.
 */
function fillMultiRests(root:HTMLElement,osmd:unknown,measureStarts:number[],total:number){
  const sheet=(osmd as {GraphicSheet?:{MeasureList?:({isMultiRestMeasure?:()=>boolean;multiRestElementSVG?:SVGGElement;parentSourceMeasure?:{multipleRestMeasures?:number}}|undefined)[][]};Sheet?:{SourceMeasures?:unknown[]}}|null);
  const list=sheet?.GraphicSheet?.MeasureList,sources=sheet?.Sheet?.SourceMeasures;if(!list||!sources)return;
  for(const row of list){
    const measure=row?.[0];
    if(!measure?.isMultiRestMeasure?.())continue;
    const group=measure.multiRestElementSVG,source=measure.parentSourceMeasure;
    if(!group||!source||!root.contains(group)||group.querySelector(".vf-stavenote"))continue;
    const index=sources.indexOf(source),span=source.multipleRestMeasures??1;if(index<0)continue;
    const count=(measureStarts[index+span]??total)-(measureStarts[index]??total);
    const box=group.getBBox(),ns="http://www.w3.org/2000/svg";
    for(let n=0;n<count;n++){
      const note=document.createElementNS(ns,"g");note.setAttribute("class","vf-stavenote multirest-standin");
      const mark=document.createElementNS(ns,"rect");
      mark.setAttribute("x",String(box.x+box.width/2-1));mark.setAttribute("y",String(box.y));mark.setAttribute("width","2");mark.setAttribute("height",String(Math.max(box.height,1)));mark.setAttribute("fill","none");
      note.appendChild(mark);group.appendChild(note);
    }
  }
}
function overlay(root:HTMLDivElement,className:string,text:string,x:number,y:number){const item=document.createElement("span");item.className=`practice-overlay ${className}`;item.textContent=text;item.style.left=`${x}px`;item.style.top=`${y}px`;item.dataset.measure=String(overlayMeasure);(overlaySink??root).appendChild(item);return item}

/**
 * unitsPerBeat is how many exact integer `.d` units make one quarter-note
 * beat — 4 for hand-authored pieces (their d values are sixteenth-notes),
 * or whatever deriveScoreEvents sized the piece to (8 for a piece with
 * 32nd notes, 16 for 64ths — see resolveUnitsPerWhole there). Onsets are
 * summed as exact integers, never rounded, so a run of 32nd notes can't
 * drift the beat count the way rounding-to-the-nearest-sixteenth did. A
 * count-marker syllable ("e"/"+"/"a") only exists at the four traditional
 * sixteenth-note grid points within a beat; a note landing anywhere finer
 * than that (a 32nd or 64th off-grid) gets no syllable at all rather than
 * a misleading/duplicate one.
 */
/**
 * Tints the bar Listen will start from, MuseScore style. The tint is an SVG
 * rect inside the bar's own <g>, sized from getBBox in the same local
 * coordinates, so it lines up at any zoom and sits behind the notes. It
 * covers the staff itself: top to bottom line (the five unclassed, zero-height
 * paths VexFlow draws), starting after any clef, key or time signature, so a
 * first bar doesn't also light up its tempo mark. A re-render draws fresh
 * bars, so syncNotesAndOverlays puts it back.
 */
function markPlayStart(root:HTMLElement,from:number|null,to:number|null=from){
  root.querySelectorAll(".play-start-bar").forEach(node=>node.remove());
  if(from===null)return;
  tintBars(root,from,to??from,"play-start-bar");
}
/** Saved tricky bits in this piece, as yellow bands ("Show on the page", Tricky bits). Same painting as the selection. */
function markTrickyBits(root:HTMLElement,ranges:{from:number;to:number}[]){
  root.querySelectorAll(".tricky-bar").forEach(node=>node.remove());
  for(const range of ranges)tintBars(root,range.from,range.to,"tricky-bar");
}
/**
 * How much taller the window is now than with the browser's toolbars showing (iPhone Safari's collapsed address
 * bar): window height minus 100svh, measured by a hidden probe. 0 on desktops and wherever svh is unsupported.
 */
function smallViewportGap(){
  if(typeof document==="undefined")return 0;
  let probe=document.getElementById("svh-probe");
  if(!probe){probe=document.createElement("div");probe.id="svh-probe";probe.setAttribute("aria-hidden","true");probe.style.cssText="position:fixed;left:0;top:0;width:0;height:100svh;visibility:hidden;pointer-events:none";document.body.appendChild(probe)}
  return Math.max(0,Math.round(window.innerHeight-probe.offsetHeight));
}
/** One band of tints over bars from..to (measure positions), closed up at the bar lines inside a line. */
function tintBars(root:HTMLElement,from:number,to:number,className:string){
  const tints:SVGRectElement[]=[];
  for(let measure=from;measure<=to;measure++){
    const bar=root.querySelector<SVGGElement>(`.vf-stavenote[data-measure="${measure}"]`)?.closest<SVGGElement>(".vf-measure");
    const tint=bar&&tintBar(bar,className);
    if(tint)tints.push(tint);
  }
  // Neighbouring bars on one line: close the sliver at each bar line so the selection reads as one band.
  // A bar that opens a new line starts after its clef and key, far past this reach, and stays apart.
  tints.forEach((tint,i)=>{
    const next=tints[i+1];if(!next||tint.ownerSVGElement!==next.ownerSVGElement)return;
    const x=Number(tint.getAttribute("x")),nextX=Number(next.getAttribute("x")),right=x+Number(tint.getAttribute("width"));
    if(Math.abs(Number(tint.getAttribute("y"))-Number(next.getAttribute("y")))<1&&nextX-right>=-1&&nextX-right<=14)tint.setAttribute("width",String(nextX-x));
  });
}
/** The tint behind one bar, sized to its staff. Shared by the play-from-here bar and the close-up selection so the two always match. */
function tintBar(bar:SVGGElement,className:string):SVGRectElement{
  const box=bar.getBBox(),firstNote=bar.querySelector<SVGGElement>(".vf-stavenote")?.getBBox().x??box.x+box.width;
  // The staff lines give the bar's real extent on all four sides; the bar's
  // own box also takes in a tie or slur reaching back from the previous bar
  // (Syrinx bar 7), which pulled the tint half a bar to the left.
  // Other flat unclassed paths live in the bar too (an 8va bracket, the
  // dashes after "accel. poco a poco"), and taking them as staff lines
  // stretched the tint up over the lines above (Arnold's Fantasy, bar 18).
  // The staff is the run of five evenly spaced ones.
  const flat=[...bar.children].filter((child):child is SVGPathElement=>child instanceof SVGPathElement&&!child.getAttribute("class")&&child.getBBox().height<1).map(line=>line.getBBox()).sort((a,b)=>a.y-b.y);
  const staffAt=flat.findIndex((line,i)=>{
    const five=flat.slice(i,i+5);if(five.length<5)return false;
    const gap=five[1].y-five[0].y;
    return gap>2&&five.every((l,k)=>k===0||Math.abs(l.y-five[k-1].y-gap)<.75);
  });
  const lines=staffAt>=0?flat.slice(staffAt,staffAt+5):flat;
  const top=lines.length?Math.min(...lines.map(line=>line.y)):box.y,bottom=lines.length?Math.max(...lines.map(line=>line.y)):box.y+box.height;
  const left=lines.length?Math.min(...lines.map(line=>line.x)):box.x,right=lines.length?Math.max(...lines.map(line=>line.x+line.width)):box.x+box.width;
  const lead=[...bar.querySelectorAll<SVGGElement>(".vf-clef,.vf-keysignature,.vf-timesignature")].map(sign=>sign.getBBox()).filter(sign=>sign.x<firstNote).reduce((edge,sign)=>Math.max(edge,sign.x+sign.width+4),left);
  // Square and exactly as tall as the staff: no padding past the outer lines, no rounded corners to leave notches between bars.
  const rect=document.createElementNS("http://www.w3.org/2000/svg","rect");
  rect.setAttribute("class",className);
  rect.setAttribute("x",String(lead));rect.setAttribute("y",String(top));
  rect.setAttribute("width",String(Math.max(0,right-lead)));rect.setAttribute("height",String(bottom-top));
  bar.insertBefore(rect,bar.firstChild);
  return rect;
}
/**
 * One felt beat and one full bar, in `.d` units, for a time signature: the
 * beat-type note (a quarter in 3/4, an eighth in 3/8, a half in 2/2), or a
 * dotted quarter in compound time (6/8, 9/8, 12/8), where the eighths are felt
 * in threes. Shared by the beat sticks and the metronome that follows playback,
 * so the two can never disagree about where a beat is.
 */
function meterBeat(meter:{beats:number;beatType:number},unitsPerBeat:number){const {beatLength,barLength}=meterGrid(meter,unitsPerBeat);return {beatLen:beatLength,fullBar:barLength}}

/** Staff-line geometry only. Text, slurs, dynamics and beams deliberately do
 * not participate, because their bounding boxes differ from bar to bar and
 * made the rhythm guides wander vertically. */
function unscaledBox(element:Element,scale:number){
  const box=element.getBoundingClientRect();
  return new DOMRect(box.x/scale,box.y/scale,box.width/scale,box.height/scale);
}
function staffFrame(measure:SVGGElement|undefined,rootBox:DOMRect,scale=1){
  if(!measure)return null;
  const lines=[...measure.children].filter((child):child is SVGPathElement=>child instanceof SVGPathElement&&!child.getAttribute("class")).map(line=>unscaledBox(line,scale)).filter(box=>box.width>20&&box.height<2);
  if(!lines.length)return null;
  return {top:Math.min(...lines.map(line=>line.top))-rootBox.top,bottom:Math.max(...lines.map(line=>line.bottom))-rootBox.top,right:Math.max(...lines.map(line=>line.right))-rootBox.left};
}
function placePracticeOverlaysInner(root:HTMLDivElement,scoreEvents:{p:string|null;d:number}[],measureStarts:number[],unitsPerBeat:number,keyAccidentals:Set<string>,displayPitches?:(string|null)[],noteKeys?:string[][],unmetered=false,syllables?:(string|null)[],visible:OverlayVisibility={names:true,solfege:true,accidentals:true,tonguing:true,sticks:true},meters?:{beats:number;beatType:number}[],fromMeasure=1){
// A pass from bar N on (a long piece drawn a couple of systems at a time) clears and redoes only bars N onward.
root.querySelectorAll<HTMLElement>(".practice-overlay").forEach(n=>{if(fromMeasure<=1||Number(n.dataset.measure)>=fromMeasure)n.remove()});
const all=[...root.querySelectorAll<SVGGElement>(".vf-stavenote[data-event]")].filter(note=>Number(note.dataset.measure)>=fromMeasure);
// EVERY layout read happens here, before a single node is appended. Mixing
// reads and writes forces the browser to re-lay-out the whole score on each
// read; in a book of a few thousand notes that alone was seconds of work.
// Overlay positions are paper coordinates, never magnified screen pixels.
const scale=root.offsetWidth?root.getBoundingClientRect().width/root.offsetWidth:1;
const rootBox=unscaledBox(root,scale);
const noteBox=new Map<Element,DOMRect>(),byMeasure=new Map<number,SVGGElement[]>();
for(const note of all){
  noteBox.set(note,unscaledBox(note,scale));
  // Bucket by measure once: the old code re-filtered all notes for every
  // measure, which is quadratic in the size of the book.
  const index=Number(note.dataset.measure);
  const bucket=byMeasure.get(index);
  if(bucket)bucket.push(note);else byMeasure.set(index,[note]);
}
const measureBoxes=new Map<Element,DOMRect>(),frames=new Map<Element,ReturnType<typeof staffFrame>>();
// Staff frames are layout reads too. They used to be read inside the bar loop below, right after the previous bar's labels were appended, so the browser re-laid-out the whole score once per bar (seconds on a long piece).
for(const group of byMeasure.values()){const node=group[0].closest<SVGGElement>(".vf-measure");if(node&&!measureBoxes.has(node)){measureBoxes.set(node,unscaledBox(node,scale));frames.set(node,staffFrame(node,rootBox,scale))}}
for(let measure=Math.max(1,fromMeasure);measure<=measureStarts.length;measure++){const group=byMeasure.get(measure);if(!group?.length)continue;overlayMeasure=measure;const start=measureStarts[measure-1],end=measureStarts[measure]??scoreEvents.length,
// The bar's own time signature, not an assumed 4/4 (see meterBeat). A first
// bar holding less than its meter is a pickup: it is the END of a bar, so its
// first note does not fall on beat 1 (Amazing Grace starts on beat 3), and
// `pickup` shifts it there.
meter=meters?.[measure-1]??{beats:4,beatType:4},
// Scale and exercise books marked unmetered never build a beat plan. Their
// note durations still drive playback, but no meter, pickup, count or guide
// calculation runs for the page overlay.
plan=unmetered?null:measureBeatOffsets(scoreEvents.slice(start,end).map(event=>event.d),meter,unitsPerBeat,measure===1),
fullBar=plan?.barLength??0,content=plan?.contentLength??0,ancestor=group[0].closest<SVGGElement>(".vf-measure"),measureBox=ancestor?measureBoxes.get(ancestor):undefined,frame=ancestor?frames.get(ancestor)??null:null;
// Two notes rendered close together (a fast run, or a note right after a
// dotted/off-grid one that got no syllable of its own) can sit closer than
// a label's own text is wide — labels would print on top of each other.
// Each row (note names, solfège, counts) tracks its own previous surviving
// label's right edge in the same left-to-right walk the notes are already
// in, so a label that would collide just doesn't render, rather than
// overlapping. Note names and solfège share the same lane (only one is
// ever visible at a time — see engraved.css's [data-note-display]) but are
// tracked separately since only one of them being on-screen doesn't mean
// they'd collide at the same x the same way.

// Which letters have already been marked in the bar currently being laid
// out. An accidental holds for the rest of its measure, so a B♭ written
// once applies to every later B in that bar — those repeats are marked
// too, in a second colour, because the player has to remember them rather
// than read them.
group.forEach(note=>{const index=Number(note.dataset.event),event=scoreEvents[index];
  // A grace note borrows its time from the note it decorates rather than
  // occupying a beat position of its own (deriveScoreEvents gives it
  // d=0, the only events that ever do) — it isn't "on" any beat, so it
  // gets no note-name/solfège/count label at all, rather than a label
  // that duplicates or crowds out the main note right next to it.
  if(event?.d===0)return;
  const box=noteBox.get(note)!,x=box.left-rootBox.left+box.width/2;
  // Sits above the accidental lane (-18) rather than sharing it, so a
  // tongued note with a key-signature accidental doesn't overlap its own
  // syllable label.
  if(visible.tonguing&&syllables?.[index])overlay(root,"tonguing-marker",syllables[index]!,x,box.top-rootBox.top-(visible.names||visible.solfege?56:34));

});
// Grace notes are excluded here too (same reasoning) — a duplicate onset
// with a real note right after it, rather than a proper beat position of
// its own, was throwing off the left/right anchor search below.
if(unmetered||!plan)continue;
if(!visible.sticks)continue;
const onsets=new Map<number,number>();let measureOnset=0;for(let eventIndex=start;eventIndex<end;eventIndex++){onsets.set(eventIndex,measureOnset);measureOnset+=scoreEvents[eventIndex]?.d??0}
const anchors:{t:number;x:number}[]=[];group.forEach(node=>{const eventIndex=Number(node.dataset.event),d=scoreEvents[eventIndex]?.d??0;if(d>0){const box=noteBox.get(node)!;anchors.push({t:onsets.get(eventIndex)??0,x:box.left-rootBox.left+box.width/2})}});const right=frame?.right??(measureBox?measureBox.right-rootBox.left:anchors.at(-1)!.x+34),
// One stick per beat of the music actually in the bar. A bar can hold more
// or less than its time signature (a pickup, the shortened last bar that
// balances it, or a bar that genuinely runs long), so the count comes from
// the notes, and the sticks start on the first real beat after a pickup.
measureUnits=content||fullBar;anchors.push({t:measureUnits,x:right});const top=frame?frame.top-54:(measureBox?.top??Math.min(...group.map(n=>noteBox.get(n)!.top)))-rootBox.top-7;for(const [k,target] of plan.offsets.entries()){const left=[...anchors].reverse().find(a=>a.t<=target)??anchors[0],next=anchors.find(a=>a.t>=target)??anchors.at(-1)!,ratio=next.t===left.t?0:(target-left.t)/(next.t-left.t);const stick=overlay(root,"beat-stick","",left.x+(next.x-left.x)*ratio,top);stick.style.setProperty("--staff-h",`${frame?frame.bottom-frame.top:40}px`);
// Each stick says how long its own beat lasts, whatever the meter: red is always a quarter (so 7/8 as 3+2+2 reads
// dotted quarter, quarter, quarter), sand a dotted quarter, blue an eighth, teal anything shorter, green a half or more.
const beatQuarters=((plan.offsets[k+1]??plan.barLength)-target)/unitsPerBeat;stick.dataset.beat=beatQuarters>=1.99?"long":Math.abs(beatQuarters-1.5)<.01?"dotted":Math.abs(beatQuarters-1)<.01?"quarter":Math.abs(beatQuarters-.5)<.01?"eighth":"short"
// Every eighth: a thin stick on each eighth inside a beat longer than one, in the beat's own colour (Nov 20).
if(visible.eighths){const end=plan.offsets[k+1]??plan.barLength,step=unitsPerBeat/2;for(let at=target+step;at<end-.001;at+=step){const l=[...anchors].reverse().find(a=>a.t<=at)??anchors[0],n=anchors.find(a=>a.t>=at)??anchors.at(-1)!,r=n.t===l.t?0:(at-l.t)/(n.t-l.t);const sub=overlay(root,"beat-stick beat-stick--eighth","",l.x+(n.x-l.x)*r,top);sub.style.setProperty("--staff-h",`${frame?frame.bottom-frame.top:40}px`);sub.dataset.beat=stick.dataset.beat}}}}}

export function placePracticeOverlays(...args:Parameters<typeof placePracticeOverlaysInner>){
  const root=args[0],fragment=document.createDocumentFragment();
  overlaySink=fragment;
  try{placePracticeOverlaysInner(...args)}finally{overlaySink=null}
  root.appendChild(fragment);
}

/**
 * A fermata is a modifier glyph hanging off a notehead, and VexFlow gives it
 * no class of its own — it is a bare <path> inside .vf-modifiers, exactly
 * like an accidental. Shape tells them apart: a fermata is a wide, shallow
 * arc (about 18x10), while accidentals are tall and narrow (6x22) and a
 * tenuto is a near-flat line. Comparing width to height rather than to fixed
 * pixels keeps it true at any zoom.
 *
 * This matters beyond the tooltip text: score clicks give [data-theory] the
 * first say and return, so tagging the fermata is also what stops a tap on
 * it being read as a tap on the note underneath — which was starting a drone.
 */
/**
 * Redraws every slur as an even arch.
 *
 * OSMD hands VexFlow a curve whose two control points sit near its own
 * ends, so a slur over a leap came out as a slanted stroke with a hook at
 * one end, and a slur between neighbouring notes was nearly flat. Engraved
 * slurs (and MuseScore's) are symmetric arches whose height grows with
 * their length but stays within bounds. So each slur keeps OSMD's two end
 * points (the one nearer the notes moved out on a steep leap, so the slope
 * stays under 45°) and the side it bows to, and gets a new symmetric
 * curve that bows straight up or down:
 *
 * - height ≈ 0.45 × √(length in staff spaces), held between 0.8 and 2.2
 *   staff spaces, so a two-note slur visibly curves and a long phrase
 *   doesn't balloon;
 * - raised further only where a note in between would otherwise poke
 *   through it (at most 4 spaces);
 * - thin at the ends and about 0.18 of a space thick in the middle, the
 *   way VexFlow draws it.
 *
 * Runs after every engrave (reader and PDF), on the SVG itself.
 */
/** When you last touched, typed, scrolled or stepped through history: background drawing waits for it. */
let lastInputAt=0;
/**
 * Lines drawn per batch of a long score. OSMD lays out everything from bar 1 again for each batch, so small batches
 * are slower overall: a 47-line exercise took 739 ms of drawing at 2 lines, 454 ms at 6, 424 ms at 10 (Nov 30).
 * 6 is most of the gain while one batch stays short enough not to hold up a tap.
 */
const SYSTEMS_PER_BATCH=6;
if(typeof window!=="undefined"){
  const touched=()=>{lastInputAt=performance.now()};
  for(const type of ["pointerdown","keydown","wheel","touchstart","popstate"])window.addEventListener(type,touched,{capture:true,passive:true});
}
function reshapeSlurs(root:Element){
  root.querySelectorAll<SVGSVGElement>("svg").forEach(svg=>{
    const curves=[...svg.querySelectorAll<SVGPathElement>("g.vf-curve > path")];
    if(!curves.length)return;
    // One staff space in this SVG's units, from the noteheads.
    const heads=[...svg.querySelectorAll<SVGGraphicsElement>(".vf-notehead")].slice(0,40).map(head=>head.getBBox().height).filter(height=>height>0).sort((a,b)=>a-b);
    const space=heads.length?heads[Math.floor(heads.length/2)]:10;
    const notes=[...svg.querySelectorAll<SVGGraphicsElement>("g.vf-stavenote")].map(note=>note.getBBox());
    const headCenters=[...svg.querySelectorAll<SVGGraphicsElement>(".vf-notehead")].map(head=>{const b=head.getBBox();return {x:b.x+b.width/2,y:b.y+b.height/2}});
    /** The notehead an end of a slur belongs to, or null for the open end of a slur carried over a line break. */
    const headAt=(x:number)=>{let best:{x:number;y:number}|null=null;for(const head of headCenters)if(Math.abs(head.x-x)<2*space&&(!best||Math.abs(head.x-x)<Math.abs(best.x-x)))best=head;return best};
    curves.forEach(path=>{
      const n=(path.getAttribute("d")?.match(/-?\d*\.?\d+(?:e-?\d+)?/g)??[]).map(Number);
      if(n.length<12)return;
      let [x0,rawY0,,,,,x3,rawY3]=n;
      const [,,c1x,c1y,c2x,c2y,,,,y3b]=n;
      const dx0=x3-x0;
      if(!(Math.abs(dx0)>1))return;
      // Up or down, whichever side OSMD put it on (the control points'
      // side of the line between the ends).
      const chordAt=(x:number)=>rawY0+(rawY3-rawY0)*(x-x0)/dx0;
      let up=((c1y-chordAt(c1x))+(c2y-chordAt(c2x)))<0;
      // Dec 5 (her Scale Studio photos): where the ends say otherwise, the ends win. Both ends sit above their noteheads
      // for a slur over the notes; OSMD's control points on a short slur ending at a staccato dot could point the other
      // way, and the arch then bent back through the notes as a V or an S.
      const head0=headAt(x0),head3=headAt(x3);
      if(head0&&head3){const above=(rawY0-head0.y)+(rawY3-head3.y)<0;if(above!==up&&Math.abs((rawY0-head0.y)+(rawY3-head3.y))>.5*space)up=above}
      // A slur carried over a line break: OSMD starts the second half at the very left of the staff, so it arched over
      // the clef and key signature as one huge curve (and ends the first half at the right edge). Engravers start it
      // just before its note, nearly flat, so it reads as a continuation.
      if(!head0&&head3&&x3-x0>3*space){x0=x3-2.5*space;rawY0=rawY3}
      if(head0&&!head3&&x3-x0>3*space){x3=x0+2.5*space;rawY3=rawY0}
      const dx=x3-x0,dir=up?-1:1;
      // A slur over a big leap does not have to run from notehead to
      // notehead: the end nearer the notes is moved out (up for a slur
      // above) until the slope is at most 45°, as engravers do. Any
      // stricter and a slur over an octave leap floats off its first note.
      const maxRise=Math.abs(dx);
      let y0=rawY0,y3=rawY3;
      if(Math.abs(y3-y0)>maxRise){
        if(up){if(y0>y3)y0=y3+maxRise;else y3=y0+maxRise}
        else{if(y0<y3)y0=y3-maxRise;else y3=y0-maxRise}
      }
      const dy=y3-y0,width=Math.abs(dx);
      const ends=Math.min(Math.abs(y3b-n[7])||.5,1);
      let height=Math.min(2.2,Math.max(.8,.45*Math.sqrt(width/space)))*space;
      // Clear any note between the two ends (the end notes themselves are
      // what the slur starts and stops at, so they are not obstacles).
      const margin=.5*space;
      for(const box of notes){
        const t=(box.x+box.width/2-x0)/dx;
        if(t<.12||t>.88)continue;
        const chordY=y0+dy*t,edge=up?box.y:box.y+box.height;
        // Only notes on this staff line count. Without this a note in the system below, whose bottom edge is still within 8 spaces, read as sitting under the slur and bowed it into a tall thin arc (Köhler Op. 33 Book 1 No. 1, bar 45).
        if(Math.abs(box.y+box.height/2-chordY)>5*space)continue;
        if(Math.abs(edge-chordY)>8*space)continue;
        const reach=up?chordY-(edge-margin):(edge+margin)-chordY;
        if(reach>0)height=Math.max(height,Math.min(4*space,reach/(3*t*(1-t))*.75));
      }
      // Symmetric cubic: both control points lifted by c gives an apex of
      // 0.75c; the second edge is lifted a little more for the thickness.
      const c=height/.75,k=.18*space/.75;
      const at=(f:number,off:number)=>`${x0+dx*f} ${y0+dy*f+dir*off}`;
      path.setAttribute("d",`M${x0} ${y0}C${at(.2,c)},${at(.8,c)},${x3} ${y3}L${x3} ${y3+dir*ends}C${at(.8,c+k)},${at(.2,c+k)},${x0} ${y0+dir*ends}Z`);
    });
  });
}

function tagFermatas(root:HTMLDivElement,text:string,zh=false){
  root.querySelectorAll<SVGPathElement>(".vf-modifiers path").forEach(path=>{
    const box=path.getBoundingClientRect();
    if(!box.width||!box.height)return;
    const wide=box.width>box.height*1.35, notALine=box.height>box.width*0.3;
    if(!wide||!notALine)return;
    path.dataset.theoryTitle=zh?"延长记号":"Fermata";
    path.dataset.theory=text;
    path.classList.add("theory-target");
  });
}

/**
 * Tags every marking the "Musical terms" layer can explain. Signatures and
 * tempo marks are explained for the measure they sit on: the first note
 * after a signature carries the event index that says which measure that
 * is, and the score's facts say what that measure's key and meter are.
 */
/**
 * Bar numbers in a fixed lane just above the staff, at their barline. The engraver lifts a number over the highest
 * note near the start of its bar, so over a high passage (Leonore 3, bar 3) it floated far above the music. The
 * barline end of the lane is almost always clear; a number already at or below the lane is left where it is.
 */
function seatMeasureNumbers(root:HTMLDivElement){
  const staves=[...root.querySelectorAll<SVGGElement>(".vf-measure")].map(measure=>{
    const lines=[...measure.children].filter((child):child is SVGPathElement=>child instanceof SVGPathElement&&!child.getAttribute("class")).map(line=>line.getBBox()).filter(box=>box.width>20&&box.height<2);
    return lines.length?{left:Math.min(...lines.map(b=>b.x)),right:Math.max(...lines.map(b=>b.x+b.width)),top:Math.min(...lines.map(b=>b.y)),svg:measure.ownerSVGElement}:null;
  }).filter((box):box is {left:number;right:number;top:number;svg:SVGSVGElement|null}=>box!==null);
  root.querySelectorAll<SVGGElement>(".vf-text.measure-number").forEach(number=>{
    number.removeAttribute("transform");
    const box=number.getBBox(),middle=box.x+box.width/2;
    const stave=staves.filter(s=>s.svg===number.ownerSVGElement&&middle>=s.left-12&&middle<=s.right).sort((a,b)=>Math.abs(a.top-box.y)-Math.abs(b.top-box.y))[0];
    if(!stave)return;
    const shift=stave.top-4-(box.y+box.height);
    if(shift>0)number.setAttribute("transform",`translate(0 ${shift})`);
  });
}
function addTheoryTargets(root:HTMLDivElement,noteKeys?:string[][],facts?:ScoreFacts|null,measureStarts:number[]=[],zh=false){
  // Explanations are built from several sentences joined with spaces; Chinese runs sentences together after full-width punctuation.
  const tag=(node:SVGElement,title:string,text:string)=>{node.dataset.theoryTitle=title;node.dataset.theory=zh?text.replace(/([。！？；：])\s+/g,"$1").trim():text;node.classList.add("theory-target")};
  const targets:[string,{en:string;zh:string},{en:string;zh:string}][]=[
    [".vf-clef",{en:"Treble clef",zh:"高音谱号"},{en:"The curl circles the G line. Flute music is normally written in this clef.",zh:"高音谱号的圈绕着第二线，这条线就是 G。长笛谱一般都用高音谱号。"}],
    [".vf-stavetie",{en:"Tie",zh:"延音线"},{en:"Hold the connected notes as one continuous sound. Do not tongue the second note.",zh:"连起来的两个同音吹成一个长音，第二个音不要再吐音。"}],
    [".vf-curve",{en:"Slur",zh:"连奏线"},{en:"Connect the notes smoothly. Tongue the first note, then keep the air flowing through the rest.",zh:"音和音连贯地接起来：只吐第一个音，后面的音靠气息连过去。"}],
  ];
  targets.forEach(([selector,title,text])=>root.querySelectorAll<SVGElement>(selector).forEach(node=>tag(node,title[zh?"zh":"en"],text[zh?"zh":"en"])));

  tagFermatas(root,zh?"这个音要比写的时值更长一些，长多少看乐句的需要。":"Hold the note longer than its written value. Choose how much longer according to the phrase.",zh);

  const notes=[...root.querySelectorAll<SVGGElement>(".vf-stavenote[data-event]")];
  const eventAfter=(node:Element)=>{
    const next=notes.find(note=>node.compareDocumentPosition(note)&Node.DOCUMENT_POSITION_FOLLOWING);
    const event=next?Number(next.dataset.event):NaN;
    return Number.isFinite(event)?event:undefined;
  };
  const measureAfter=(node:Element)=>{
    const event=eventAfter(node);
    return event===undefined||!measureStarts.length?undefined:facts?.measures[measureForEvent(event,measureStarts)-1];
  };

  root.querySelectorAll<SVGElement>(".vf-timesignature").forEach(node=>{
    const meter=measureAfter(node);
    if(meter){const {title,text}=timeSignatureText(meter,zh);tag(node,title,text)}
    else tag(node,zh?"拍号":"Time signature",zh?"上面的数字是每小节几拍，下面的数字说明什么音符算一拍。":"The top number gives beats per measure; the bottom number identifies the beat value.");
  });

  root.querySelectorAll<SVGElement>(".vf-keysignature").forEach(node=>{
    const measure=measureAfter(node);
    if(measure&&facts){
      // The measures this signature governs: from here to the next written
      // key, so a natural minor exercise is not credited with the raised
      // 7th of the harmonic minor one after it.
      const from=facts.measures.indexOf(measure);
      const until=facts.measures.findIndex((entry,index)=>index>from&&entry.keyWritten);
      const {title,text}=keySignatureFromFifths(measure.fifths,measure.mode,facts.lastPitch,facts.measures.slice(from,until<0?undefined:until),zh);
      tag(node,title,text);return;
    }
    const event=eventAfter(node);
    const altered=event===undefined?undefined:noteKeys?.[event];
    tag(node,zh?"调号":"Key signature",altered?keySignatureFromNotes(altered,zh)
      :zh?"告诉你哪些音要升或降，一直到调号改变为止；临时记号可以临时改掉它们。":"Shows which notes are sharped or flatted for the rest of the piece, unless an accidental changes one.");
  });

  // Metronome marks, matched to the score's own marks by measure, then by
  // order if the measure lookup fails.
  root.querySelectorAll<SVGGElement>(".vf-stavetempo").forEach((node,index)=>{
    const event=eventAfter(node);
    const measureNumber=event===undefined||!measureStarts.length?undefined:measureForEvent(event,measureStarts);
    const mark=facts?.metronomes.find(entry=>entry.measure===measureNumber)??facts?.metronomes[index];
    const {title,text}=metronomeText(mark,mark?facts?.measures[mark.measure-1]:undefined,node.textContent??"",zh);
    tag(node,title,text);
  });

  // Tempo and expression words. Only the ones the glossary knows: a
  // tooltip that says "this is text" teaches nothing.
  root.querySelectorAll<SVGTextElement>(".vf-text:not(.measure-number) text").forEach(node=>{
    const words=node.textContent?.trim()??"";
    const explained=performanceTermText(words,facts?.metronomes.find(entry=>entry.words===words),zh);
    if(explained)tag(node,explained.title,explained.text);
    // One style per kind of marking, whatever OSMD's own tempo-word list happened to catch.
    const style=directionStyle(words);
    if(style){node.setAttribute("font-weight",style==="tempo"?"bold":"normal");node.setAttribute("font-style",style==="tempo"?"normal":"italic")}
    // A mixed marking ("un poco rit. a tempo.") gets each part its own style.
    const runs=directionRuns(words);
    if(runs){
      node.textContent="";
      runs.forEach((run,index)=>{
        const span=document.createElementNS("http://www.w3.org/2000/svg","tspan");
        span.textContent=(index?" ":"")+run.text;
        span.setAttribute("font-weight",run.style==="tempo"?"bold":"normal");
        span.setAttribute("font-style",run.style==="tempo"?"normal":"italic");
        node.appendChild(span);
      });
    }
  });
}

/**
 * The catalog's title and composer win over whatever the file carries (often
 * a website name or a surname only). The page heading shows both; the book
 * layout hides that heading and lets OSMD draw them, so they have to be in the
 * XML too. Without a composer the file's own one is dropped.
 */
function prepareScore(xml: string,title:string,composer?:string,reminders?:(indexes:number[])=>void) {
  const document = new DOMParser().parseFromString(normalizeMeasureRests(xml), "application/xml");
  const root=document.documentElement;
  // Many files have no title at all (OSMD then prints "Untitled Score") or a
  // website name in it, so the catalog title is always written in, and a
  // movement title that would compete with it goes.
  let work=root?.querySelector(":scope > work");
  if(root&&!work){work=document.createElement("work");root.insertBefore(work,root.firstElementChild)}
  let workTitle=work?.querySelector(":scope > work-title");
  if(work&&!workTitle){workTitle=document.createElement("work-title");work.appendChild(workTitle)}
  workTitle?.replaceChildren(title);
  root?.querySelectorAll(":scope > movement-title").forEach(node=>node.remove());
  document.querySelectorAll('creator[type="composer"]').forEach(node => node.remove());
  if(composer&&root){
    let identification=root.querySelector(":scope > identification");
    if(!identification){identification=document.createElement("identification");root.insertBefore(identification,root.querySelector(":scope > defaults, :scope > credit, :scope > part-list"))}
    const creator=document.createElement("creator");creator.setAttribute("type","composer");creator.textContent=composer;
    identification.insertBefore(creator,identification.firstChild);
  }
  if(reminders)reminders(addReminderAccidentals(document));
  return new XMLSerializer().serializeToString(document);
}

export type ReaderControls={
  /** Write the score out as a PDF file the reader can keep. */
  download:()=>void;
  /** True while that PDF is being written. */
  exporting:boolean;
  bpm:number;
  setTempo:(tempo:number)=>void;
  metronome:boolean;
  toggleMetronome:()=>void;
  /** True while the score is sounding, whoever started it. */
  playing:boolean;
  /**
   * Start playback at a note, by its index in the score's event list — the
   * same index the overlay arrays (displayPitches, syllables) use, so a
   * caller that built those already knows where each of its sections
   * begins. Passing the index the transport is already playing from stops
   * instead, which is what makes one button a play/stop toggle.
   */
  playFromEvent:(eventIndex:number)=>void;
  /** Which event playback last started from, or null when stopped. */
  playingFrom:number|null;
  /**
   * The event the music is ON right now, which is not where it started —
   * a host listing exercises needs the moving one to know which of them is
   * sounding once playback has run past the first.
   */
  playingEvent:number|null;
};
/**
 * The composer card: who wrote this and where the piece comes from. Plain
 * facts only, written in content/composers.json and the catalog's `about`.
 */
function StoryCard({composer,title,story,style,zh,onClose}:{composer:string;title:string;story:NonNullable<ScoreViewerConfig["story"]>;style:React.CSSProperties;zh:boolean;onClose:()=>void}){
  const info=story.composer;
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==="Escape")onClose()};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key)},[onClose]);
  const facts=composerFacts(info,zh);
  return <div className="story-card" style={style} role="dialog" aria-label={composer}>
    <strong>{story.name??composer}</strong>{facts&&<small>{facts}</small>}
    {info?.bio&&<p>{zh?info.zhBio??info.bio:info.bio}</p>}
    {story.about&&<p className="story-card__piece"><b>{story.year?title.endsWith(")")?`${title.slice(0,-1)}${zh?"，":", "}${story.year})`:`${title} (${story.year})`:title}</b> {story.about}</p>}
    {story.tempoHint&&<p>{story.tempoHint}</p>}
  </div>;
}


// Dec 2: when one reader replaces another (Next in a book remounts it), its bars must not fade in again: that read as the
// header glitching on every Next. React renders the new reader before the old one unmounts, so a reader still mounted
// while this one first renders means this is a step, not an arrival.
let readersMounted=0;
export function ScoreViewer({config,toolbar,settings,aside,printConfig,practiceActions,practiceRow,stage,dock,onPracticeNote,practiceEvent,defaultNoteSpacing,onTempoChange,unmetered=false,lineBreak,practiceTempo,scoreMarks,headerActions,headerEnd,listEnsureId,save,clockTarget,storageId,extraSystemSpacing=0,paperTop}:{config:ScoreViewerConfig;toolbar?:React.ReactNode;settings?:(controls:ReaderControls)=>React.ReactNode;/** Pinned below the music inside the scroll area — for a live readout that has to stay visible while the page scrolls. */aside?:React.ReactNode;/** Title and music to print instead of what is on screen. The PDF is written with jsPDF's built-in Latin-1 fonts, which cannot encode Chinese at all, so a Chinese book prints from an English copy of itself. */printConfig?:{title:string;asset:string};practiceActions?:React.ReactNode;/** A tool row of the host's own, stacked above mark-up's row so both modes can be open at once. */practiceRow?:React.ReactNode;/** Replaces the music area in place (e.g. a close-up view) while the toolbar stays. The engraving stays mounted underneath so its layout survives the switch. */stage?:React.ReactNode|((view:{fingering:boolean})=>React.ReactNode);/** A panel under the music, on the same canvas, that shrinks the score instead of covering it. */dock?:React.ReactNode;onPracticeNote?:(event:number)=>void;practiceEvent?:number;/** Starting note spacing, for books whose notes are faster than the exercise default assumes. Overridden by a saved preference. */defaultNoteSpacing?:number;onTempoChange?:(tempo:number)=>void;unmetered?:boolean;lineBreak?:{value:boolean;onChange:(value:boolean)=>void};practiceTempo?:{value:boolean;onChange:(value:boolean)=>void};scoreMarks?:(context:ScoreMarksContext)=>React.ReactNode;headerActions?:(controls:ReaderControls)=>React.ReactNode;/** For a list entry that is saved on first use (Scale Studio's setup): see StatusButton's ensureId. */listEnsureId?:()=>string|null;/** Icons on the right of the top bar, before the practice clock (Scale Studio's Download PDF). */headerEnd?:(controls:ReaderControls)=>React.ReactNode;save?:{saved:boolean;onToggle:()=>void;label:string;savedLabel:string};clockTarget?:import("../lib/practiceClock").ClockTarget;/** What this score's own memory (pins, drone mode, pencil marks, reading aids) is kept under. Defaults to `config.id`; Scale Studio passes its saved set, since its `config.id` changes with every setting. */storageId?:string;extraSystemSpacing?:number;/** Pinned to the page's top-left corner, beside the centred title (an excerpt's tempo and tally). */paperTop?:React.ReactNode}) {
  const [stepped]=useState(()=>typeof window!=="undefined"&&readersMounted>0);
  useEffect(()=>{readersMounted++;return()=>{readersMounted--}},[]);
  const {t,lang}=useLanguage();
  const zh=lang==="zh";
  // Transposition (lib/transpose.ts), remembered per piece. The written key and range come from the loaded XML.
  const transposeStore=`cookie:reader-transpose:${config.id}`;
  // Read before the first engrave (not in an effect), so a remembered key does not draw the piece twice.
  const savedTransposition=(store:string):Transposition=>{
    if(!config.transposable||typeof window==="undefined")return {semitones:0,octave:0};
    try{const saved=JSON.parse(localStorage.getItem(store)??"null");if(saved&&Number.isInteger(saved.semitones)&&Number.isInteger(saved.octave))return {semitones:Math.max(-6,Math.min(6,saved.semitones)),octave:Math.max(-1,Math.min(1,saved.octave))}}catch{/* The written key. */}
    return {semitones:0,octave:0};
  };
  const [transposition,setTranspositionState]=useState<Transposition>(()=>savedTransposition(transposeStore));
  const [transposeInfo,setTransposeInfo]=useState<{written:KeySig;plan:TransposePlan|null;low:number|null;high:number|null;lowName:string;highName:string}|null>(null);
  // Another piece in the same reader (a book's next number): its own remembered key.
  const [transposeFor,setTransposeFor]=useState(transposeStore);
  if(transposeFor!==transposeStore){setTransposeFor(transposeStore);setTranspositionState(savedTransposition(transposeStore))}
  function setTransposition(next:Transposition){
    // The piece is re-engraved in the new key, so whatever was sounding stops first.
    if(playing)stopPlayback();if(smartRunning)stopAutoDrone();
    setTranspositionState(next);
    try{if(next.semitones||next.octave)localStorage.setItem(transposeStore,JSON.stringify(next));else localStorage.removeItem(transposeStore)}catch{/* This visit only. */}
  }
  /** The XML as the reader should see it: moved into the chosen key, with its range noted for the warning. */
  function transposeForReader(xml:string,move:Transposition,note=true){
    if(!config.transposable)return xml;
    const written=readKey(xml);
    if(!move.semitones&&!move.octave){if(note)setTransposeInfo({written,plan:null,low:null,high:null,lowName:"",highName:""});return xml}
    const plan=planFor(written,move),moved=transposeXml(xml,plan);
    if(note)setTransposeInfo({written,plan,low:moved.low,high:moved.high,lowName:moved.lowName,highName:moved.highName});
    return moved.xml;
  }
  const transposePlan=transposeInfo?.plan??null;
  /** The piece's hand-set drone notes, in the key it is shown in. */
  const authoredDrone=transposePlan&&config.smartDrone?config.smartDrone.map(change=>({...change,pitch:change.pitch&&movePitchName(change.pitch,transposePlan),...(change.displayPitch?{displayPitch:movePitchName(change.displayPitch,transposePlan)}:{})})):config.smartDrone;
  const theoryZh=useRef(zh);theoryZh.current=zh;
  const {bpm,setBpm,setPlaybackBpm,metro,toggleMetro,stopMetro,toggleDrone,stopAllDrones,drones,initializeScore,setAccent,getAudio,alignMetronome,metroHeld,setBeats,beats:metroBeats,setSubdivision:setEngineSubdivision}=usePracticeAudio();
  // The steady click subdivides too, not only the click track; the tools-panel metronome goes back to plain beats on leaving.
  const [droneArmed,setDroneArmed]=useState(false);
  // Notification pills say their piece and go: about 2.5 seconds on screen.
  const [droneHint,setDroneHint]=useState(false),droneHintTimer=useRef(0);
  const [notice,setNotice]=useState(""),noticeTimer=useRef(0);
  const {bits:trickyBits}=useTrickyBits(),router=useRouter(),initialBarsApplied=useRef(false);
  const pieceBits=trickyBits.filter(bit=>bit.pieceId===config.id);
  // What the yellow bands should cover now; the re-render pass reads it, so a fresh engraving gets them back.
  const trickyRangesRef=useRef<{from:number;to:number}[]>([]);
  function flashDroneHint(){/* Where there is hover, the button's own tooltip says this; the pill is for touch. */if(window.matchMedia("(hover:hover)").matches)return;setDroneHint(true);window.clearTimeout(droneHintTimer.current);droneHintTimer.current=window.setTimeout(()=>setDroneHint(false),2500)}
  const [accompanimentMode,setAccompanimentMode]=useState<'off'|'piano'|'both'>('piano'),[pianoLoading,setPianoLoading]=useState(false),[pianoError,setPianoError]=useState('');
  const playbackAccompaniment=useRef<'off'|'piano'|'both'>('off');
  const accompanimentNotes=useRef<AccompanimentNote[]>([]),pianoSamples=useRef<Map<number,AudioBuffer>|null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the accompaniment's asset and reading part change together, with the piece; the asset is the key.
  useEffect(()=>{let current=true;accompanimentNotes.current=[];if(config.accompaniment)fetch(config.accompaniment.asset).then(r=>{if(!r.ok)throw new Error('Could not load accompaniment');return r.text()}).then(xml=>{if(current)accompanimentNotes.current=readAccompaniment(xml,config.accompaniment!.readingPartId).notes}).catch(error=>{if(current)setPianoError(error.message)});return()=>{current=false}},[config.accompaniment?.asset]);
  // The Drone button's two jobs, picked in its menu: hold a note you tap, or follow the music bar by bar
  // (the piece's hand-set drone if it has one, otherwise the longest-held pitch of each bar). Remembered per piece.
  const [droneMode,setDroneModeState]=useState<"tap"|"auto">(config.smartDrone?"auto":"tap");
  // Auto drone switched on over a running click track: it rides the click track's own note times (tempo changes,
  // bar taps and all) instead of starting a second timeline with its own count-in, which drifted behind the clicks.
  const trackDroneRef=useRef(false),trackDroneNodes=useRef<AudioScheduledSourceNode[]>([]);const [trackDrone,setTrackDrone]=useState(false);
  const [smartRunning,setSmartRunning]=useState(false),[smartEvent,setSmartEvent]=useState<number|null>(null);
  const smartEventRef=useRef<number|null>(null),smartTimers=useRef<number[]>([]),smartNodes=useRef<(OscillatorNode|AudioBufferSourceNode)[]>([]),smartCursorBeats=useRef<CursorBeat[]>([]);
  const smartLastBpm=useRef<number|null>(null);
  smartEventRef.current=smartEvent;
  const smartMode=useRef(false),countInPending=useRef(false);
  // Click track: the Metronome button on its own runs the score's own timeline (count-in, every meter and tempo
  // change, accel./rit., the cursor and page turns) with the melody silent, like MuseScore with the flute muted.
  const clickTrackRef=useRef(false);const [clickTrack,setClickTrack]=useState(false);
  // Metronome options (the ▾ beside it): subdivide each beat into eighths or sixteenths (remembered per piece), and
  // "steady" for a plain click that ignores the score (remembered for all pieces).
  const [subdivision,setSubdivisionState]=useState<1|2|3|4>(1),subdivisionRef=useRef<1|2|3|4>(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- setEngineSubdivision comes from usePracticeAudio and is not memoised; listing it would reset the click to 1 on every render.
  useEffect(()=>{setEngineSubdivision(subdivision);return()=>setEngineSubdivision(1)},[subdivision]);
  const [steadyClick,setSteadyState]=useState(true);
  const [countLength,setCountLength]=useState(4),[countBar,setCountBar]=useState(2);
  const smartStartedMetronome=useRef(false);
  const [countBeat,setCountBeat]=useState<number|null>(null);
  // The field holds a raw draft while it is being typed, so "1" on the way
  // to "120" isn't clamped to 40 under the cursor; it commits on blur/Enter.
  const [tempoDraft,setTempoDraft]=useState<string|null>(null);
  function commitTempo(){if(tempoDraft===null)return;const next=Number(tempoDraft);setTempoDraft(null);if(Number.isFinite(next)&&tempoDraft.trim()!=="")setBpm(next)}
  // Typing applies after a short pause, so a running click or Listen follows without closing the keyboard (typedTempo).
  useEffect(()=>{if(tempoDraft===null)return;const value=typedTempo(tempoDraft);if(value===null||value===bpm)return;const timer=window.setTimeout(()=>setBpm(value),LIVE_TEMPO_DELAY);return()=>window.clearTimeout(timer)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- setBpm comes from the audio context and is not stable; the draft and bpm are what matter.
  },[tempoDraft,bpm]);
  const {record}=useRecents("music");
  const {title,composer,asset,id,backHref,pdfPath}=config;
  // Bars joined by invisible barlines (bar-style none: every Scale Studio scale, written without bar lines) are one
  // unit to the eye, so a tap selects the whole run, not a hidden fragment of it (Nov 19, chromatic scales). A lone
  // fermata bar that closes a run joins it. Only generated XML carries this; fetched pieces return no groups.
  const hiddenBarGroups=useMemo(()=>{
    if(!asset||!asset.trimStart().startsWith("<"))return [] as {from:number;to:number}[];
    const groups:{from:number;to:number}[]=[];let start=1;
    [...asset.matchAll(/<measure\b[\s\S]*?<\/measure>/g)].forEach((match,index)=>{
      if(/<barline location="right">\s*<bar-style>none<\/bar-style>/.test(match[0]))return;
      const bar=index+1,last=groups.at(-1);
      if(bar>start)groups.push({from:start,to:bar});
      else if(last&&last.to===bar-1&&/<fermata\b/.test(match[0]))last.to=bar;
      start=bar+1;
    });
    return groups;
  },[asset]);
  // Names the back button's actual destination (e.g. "‹ Library") instead of
  // a bare arrow sitting next to the piece title, which reads as "back into
  // this piece" when it really navigates away from it. config.backLabel can
  // override; otherwise it's inferred from known destinations.
  const backLabel=config.backLabel??(backHref==="/flute-studio/music"?t.library.title:backHref==="/flute-studio/exercises"?t.exercises.title:undefined);
  // Populated from config if given, otherwise filled in by deriveScoreEvents
  // once the score has loaded (see the load effect below).
  // unitsPerBeat: how many `.d` units make one quarter-note beat. Hand-
  // authored configs (pitches/events passed in directly) are always written
  // against the legacy 4-units-per-beat grid; deriveScoreEvents works out
  // whatever grid the piece actually needs (see resolveUnitsPerWhole) and
  // overwrites this once the score loads.
  // Key, meter and tempo per measure, read from the MusicXML on every load so the
  // Musical terms layer can explain the marking you tapped, not the concept.
  const scoreFactsRef=useRef<ScoreFacts|null>(null);
  const sequenceRef=useRef<{pitches:(string|null)[];/** As printed, for names (Dec 6); a page's own displayPitches wins. */written?:(string|null)[];events:{p:string|null;d:number;tied?:boolean;articulation?:ArticulationMode;slurContinuation?:boolean;level?:number;dynamics?:DynamicPoint[];accent?:boolean;trill?:string}[];measureStarts:number[];unitsPerBeat:number;keyAccidentals:Set<string>}>({pitches:config.pitches??[],events:config.events??[],measureStarts:config.measureStarts??[],unitsPerBeat:4,keyAccidentals:new Set()});
  const scoreRef = useRef<HTMLDivElement>(null); const scoreScrollRef = useRef<HTMLDivElement>(null); const tuckHoldRef = useRef(0); const osmdRef = useRef<OSMDType | null>(null);
  // Scroll offsets (within .score-scroll's own content, not the viewport)
  // where each computed "page" starts — see computePages(). Kept in a ref
  // rather than state since only page TURNS need to re-render; the offsets
  // themselves are consumed imperatively by goToPage/the scroll-snap effect.
  const pageOffsetsRef = useRef<number[]>([0]);
  /** The height pages were last cut for, per width (see stablePageHeight). */
  const pageHeightRef = useRef<{width:number;height:number}|null>(null);
  const playbackTimers=useRef<number[]>([]); const playbackNodes=useRef<(OscillatorNode|AudioBufferSourceNode)[]>([]); const playbackPosition=useRef<{audioStart:number;unit:number;from:number}|null>(null);
  // Which overlay rows are actually on screen. Held in a ref because the
  // layout pass also runs from a ResizeObserver and from the load effect,
  // neither of which re-closes over current state.
  const overlayVisibilityRef=useRef<OverlayVisibility>({names:false,solfege:false,accidentals:false,tonguing:false,sticks:false});
  /* A still copy of the last engraving, shown while a re-render draws (Dec 2). Changing an articulation, note names or
     accidentals used to hide the whole score for a moment, so the title and music blinked. The copy sits where the
     score starts (absolute, no offsets: its static position), and the empty score keeps its old height so the page
     doesn't jump. Removed in the same frame the new engraving is shown. */
  const ghostRef=useRef<HTMLElement|null>(null);
  const holdOldEngraving=()=>{
    const host=scoreRef.current;
    if(!host||!host.childElementCount||ghostRef.current)return;
    const ghost=host.cloneNode(true) as HTMLElement;
    ghost.removeAttribute("id");ghost.classList.add("osmd-score--ghost");ghost.setAttribute("aria-hidden","true");
    ghost.style.position="absolute";ghost.style.width=`${host.offsetWidth}px`;ghost.style.pointerEvents="none";
    host.style.minHeight=`${host.offsetHeight}px`;host.classList.add("osmd-score--swap");
    host.before(ghost);ghostRef.current=ghost;
  };
  const [loading,setLoading]=useState(true); const [error,setError]=useState(""); const [selectedMeasure,setSelectedMeasureRaw]=useState<number|null>(null);  const [playing,setPlaying]=useState(false); const [playingFrom,setPlayingFrom]=useState<number|null>(null); const [playingEvent,setPlayingEvent]=useState<number|null>(null); const [annotating,setAnnotating]=useState(false);
  // A straight cut, in the commit that shows the new engraving (Dec 5). The copy used to stay two frames while the new
  // one faded in under it, which was fine where they match but doubled whatever changed: switching scale type in
  // Scale Studio showed the old and new titles and scale names on top of each other on iPad. The new score is fully
  // drawn before loading ends, so removing the copy before paint leaves no empty frame; the swap class turns the
  // fade-in off for this one change (the copy already covers the gap the fade was for).
  useLayoutEffect(()=>{if(loading||!ghostRef.current)return;const ghost=ghostRef.current,host=scoreRef.current;ghost.remove();ghostRef.current=null;if(!host)return;host.style.minHeight="";const frame=requestAnimationFrame(()=>host.classList.remove("osmd-score--swap"));return()=>cancelAnimationFrame(frame)},[loading]);
  useEffect(()=>()=>{ghostRef.current?.remove();ghostRef.current=null},[]);
  const playingRef=useRef(playing);playingRef.current=playing;
  // One selection for everything: a bar (where Listen starts) or a range of bars (Play, Loop, Close-up, Tricky bits). selectedMeasure is its first bar; rangeEnd is the last bar of a range, or null for a single bar. Bar numbers here are positions (1, 2, 3...), not printed numbers.
  const [rangeEnd,setRangeEnd]=useState<number|null>(null),[closeup,setCloseup]=useState<{from:number;to:number;numbers:{from:string;to:string}}|null>(null),[rangeMode,setRangeMode]=useState<null|"once"|"loop"|"click">(null),[rangeBarAt,setRangeBarAt]=useState<{x:number;y:number}|null>(null),[rangeBarNudge,setRangeBarNudge]=useState({x:0,y:0});
  const selection=selectedMeasure===null?null:{from:selectedMeasure,to:Math.max(selectedMeasure,rangeEnd??selectedMeasure)};
  // One bar is a selection too: close up, loop or save a single bar. (A tap still sets where Listen starts.)
  const isRange=!!selection&&selection.to>=selection.from,closeupOpen=closeup!==null;
  const selectionRef=useRef<{from:number;to:number}|null>(null);selectionRef.current=selection;
  /** Choosing a single bar (or none) always ends any range. */
  function setSelectedMeasure(next:number|null|((current:number|null)=>number|null)){setRangeEnd(null);setSelectedMeasureRaw(next)}
  function setRange(low:number,high:number){setSelectedMeasureRaw(low);setRangeEnd(high>low?high:null)}
  const rangePlay=useRef<{start:number;end:number;loop:boolean}|null>(null);
  const gesture=useRef<{id:number;type:string;x:number;y:number;bar:number;mode:"idle"|"drag"|"press";timer:number}|null>(null);
  const swallowClick=useRef(false),touchSelecting=useRef(false);
  // The last plain tap on a bar, so a second tap on the same bar soon after reads as a double tap (Dec 4: a single
  // tap used to select the bar, which got in the way of every other tap on the score). Tracked by hand because a
  // finger's double tap doesn't reliably report click.detail === 2.
  const lastBarTap=useRef<{measure:number;at:number}|null>(null);
  const guideXml=useRef("");
  const [annotationToolbar,setAnnotationToolbar]=useState<HTMLDivElement|null>(null);
  const annotatingRef=useRef(false);
  useEffect(()=>{annotatingRef.current=annotating;if(annotating){setFingerTip(null);setTheoryTip(null)}},[annotating]);
  // Page-turn mode: false (free scroll) by default until the mount effect
  // below picks a real default (stored preference, else viewport width) —
  // starting false keeps first paint identical between server and client.
  const [pageIndex,setPageIndex]=useState(0); const [pageCount,setPageCount]=useState(1);
  // Focus mode: hides the global nav/topbar/practice-bar and, where the
  // platform allows it, requests real fullscreen — an iPad-PDF-reader-style
  // "tap the page to read distraction-free" mode. See scoreClick below for
  // the tap trigger and the effect further down for the fullscreen attempt.
  const [focusMode,setFocusMode]=useState(false);
  const [noteDisplay,setNoteDisplay]=useState<NoteDisplay>("off");
  // Note names: pills above the notes or small labels under the staff, on every note or only ledger-line notes.
  const [namePlace,setNamePlace]=useState<"above"|"below">("below"),[nameScope,setNameScope]=useState<"all"|"ledger">("all");
  const nameStyleRef=useRef({place:namePlace,only:nameScope});nameStyleRef.current={place:namePlace,only:nameScope}; const [accidentals,setAccidentals]=useState(false); /* Tonguing syllables are personal (players tongue as they like), so the reader no longer shows them. */const tonguing=false; const [fingering,setFingering]=useState(false); const [rhythmMode,setRhythmMode]=useState<RhythmMode>("off");  const [magnify,setMagnify]=useState(1); const [beatTip,setBeatTip]=useState<{text:string;x:number;y:number}|null>(null);const [fingerTip,setFingerTip]=useState<{pitch:string;name:string;octave:string;solfege:string;beat:string;x:number;y:number}|null>(null); const [theoryTip,setTheoryTip]=useState<{title:string;text:string;x:number;y:number}|null>(null); const [storyCard,setStoryCard]=useState<{x:number;y:number}|null>(null);
  // Unmetered exercise books have no beat grid. Keep this effective value
  // off even if an older saved exercise preference contains a rhythm mode.
  const activeRhythmMode:RhythmMode=unmetered?"off":rhythmMode;
  // "Show on the page: Tricky bits": this piece's saved bits as yellow bands. Remembered on this device.
  const [showTricky,setShowTrickyState]=useState(false);
  useEffect(()=>{try{if(localStorage.getItem("cookie:reader-show-tricky")==="1")setShowTrickyState(true)}catch{/* off */}},[]);// eslint-disable-line react-hooks/set-state-in-effect
  const setShowTricky=(on:boolean)=>{setShowTrickyState(on);try{localStorage.setItem("cookie:reader-show-tricky",on?"1":"0")}catch{/* this visit only */}};
  const [theoryEnabled,setTheoryEnabled]=useState(false),[sizePreference,setSizePreference]=useState(.8),[fitNote,setFitNote]=useState("");
  const sizePreferenceRef=useRef(sizePreference);
  // The size the reader chose (saved and shared). The size on screen can differ: a phone zooms a short piece up to fill the page without changing this.
  const userSizeRef=useRef(.8);
  // How much vertical gap OSMD leaves between systems — user-adjustable
  // (see the Score settings panel) rather than a fixed constant, since
  // "enough breathing room" is a matter of taste once it's in a reasonable
  // range. 12 matches standard engraving density.
  const [systemSpacing,setSystemSpacing]=useState(12);
  const systemSpacingRef=useRef(systemSpacing);
  // Extra room a host asks for above every system, on top of whatever the
  // reader's own System spacing setting is. Scale Studio uses it to open a
  // real lane for its practice tempos — an annotation printed into a gap
  // that was never sized for one lands on the beams of the system above.
  const extraSystemSpacingRef=useRef(extraSystemSpacing);
  const systemSpacingTotal=()=>systemSpacingRef.current+extraSystemSpacingRef.current;
  // How much room each note gets along the staff. Notation size scales the
  // whole engraving; this changes only how tightly notes are packed, which
  // is what decides how much music fits on a line.
  const [noteSpacing,setNoteSpacing]=useState(defaultNoteSpacing??(unmetered?0.82:1));
  const noteSpacingRef=useRef(noteSpacing);
  /** Names or solfège widen the notes a little so the labels fit. Applied on top of your spacing at engrave time, never saved as your spacing. */
  const labelSpacing=useRef(1);
  const marksLayerRef=useRef<HTMLDivElement|null>(null);
  const [marksLayer,setMarksLayer]=useState<HTMLDivElement|null>(null);
  // Bumped after every engrave so a host drawing on the score knows its
  // measurements are stale — note positions change on any re-render.
  const [layoutVersion,setLayoutVersion]=useState(0);
  // Bars you are practising without saving them as a tricky bit: a tempo pill and a tally pinned above each passage's
  // first bar, like Scale Studio's, so the floating selection pill stays small. Several at once (adding one used to
  // replace the last), kept per piece until you take them off. Each has its own tally; the tempo is the reader's.
  type PracticePin={from:number;to:number};
  const [practicePins,setPracticePinsState]=useState<PracticePin[]>([]);
  const memoryId=storageId??config.id;
  const pinsKey=`cookie:practice-pins:${memoryId}`;
  useEffect(()=>{
    const load=(text:string|null)=>{let saved:PracticePin[]=[];try{const raw=JSON.parse(text??"[]");if(Array.isArray(raw))saved=raw.filter(p=>Number.isInteger(p?.from)&&Number.isInteger(p?.to))}catch{/* none */}return saved};
    let text:string|null=null;try{text=localStorage.getItem(pinsKey)}catch{/* none */}
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPracticePinsState(load(text));
    // The same piece open in another tab (Nov 26): take its pins, so a change here never saves an older list over them.
    const onStorage=(event:StorageEvent)=>{if(event.key===pinsKey)setPracticePinsState(load(event.newValue))};
    window.addEventListener("storage",onStorage);
    return()=>window.removeEventListener("storage",onStorage);
  },[pinsKey]);
  const setPracticePins=(next:PracticePin[])=>{setPracticePinsState(next);if(!storedReadable(pinsKey,"list"))return;try{if(next.length)localStorage.setItem(pinsKey,JSON.stringify(next));else localStorage.removeItem(pinsKey)}catch{/* this visit only */}};
  const samePin=(a:PracticePin,b:PracticePin)=>a.from===b.from&&a.to===b.to;
  // Which pin's metronome is looping its bars, so only that pill shows as sounding.
  const [soundingPin,setSoundingPin]=useState<string|null>(null);
  const [practicePinAt,setPracticePinAt]=useState<(PracticePin&{x:number;y:number})[]>([]);
  // Measured on the engraving (the marks layer shares .osmd-score's frame), again after every re-layout.
  useLayoutEffect(()=>{
    const root=scoreRef.current;
    if(!practicePins.length||!root||!marksLayer){setPracticePinAt([]);return}
    const frame=root.getBoundingClientRect(),bars=[...root.querySelectorAll<SVGGElement>(".vf-measure")];
    setPracticePinAt(practicePins.flatMap(pin=>{
      const bar=bars.find(measure=>Number(measure.querySelector<SVGGElement>(".vf-stavenote[data-measure]")?.dataset.measure)===pin.from);
      if(!bar)return [];
      const box=bar.getBoundingClientRect();
      return [{...pin,x:Math.max(0,Math.min(box.left-frame.left,frame.width-200)),y:box.top-frame.top-4}];
    }));
  },[practicePins,layoutVersion,marksLayer]);
  // The host's paperTop (an excerpt's tempo and tally) sits beside the opening printed tempo, in the marks layer,
  // measured again after every engrave (zoom, resize, page layout). Without a printed tempo it stays in the corner.
  const paperTopRef=useRef<HTMLDivElement|null>(null);
  const [paperTopAt,setPaperTopAt]=useState<{x:number;y:number}|null>(null);
  const hasPaperTop=!!paperTop;
  useLayoutEffect(()=>{
    const root=scoreRef.current,pill=paperTopRef.current;
    if(!hasPaperTop||!root||!marksLayer||loading||!pill){setPaperTopAt(null);return}
    setPaperTopAt(printedTempoAnchor(root,pill.offsetWidth,pill.offsetHeight));
  },[hasPaperTop,layoutVersion,marksLayer,loading]);
  const readerAnchor=useRef<{event:string;offset:number}|null>(null);
  /** Last tempo actually handed to onTempoChange; null until the first. */
  const reportTempo=useRef<number|null>(null);
  const [pageWidth,setPageWidth]=useState("900");

  /**
   * How the reader is set up is a fact about your eyes, not about the
   * piece — so it is stored once and restored everywhere, rather than
   * reset on every reload (and lost entirely whenever Scale Studio
   * rebuilt its id from a new set of scales).
   *
   * Metered and unmetered books keep separate settings: an exercise book
   * of sixteenth-note runs wants tighter packing than a piece does.
   */
  const viewPrefsKey=`cookie:reader-view:${unmetered?"exercise":"piece"}:v1`;
  /** What belongs to the screen, not the kind of music: pieces and exercises on one device share these, so the size set for one is still there for the next. */
  const screenPrefsKey="cookie:reader-view:screen:v1";
  const viewPrefsLoaded=useRef(false);
  useEffect(()=>{
    try{
      // Each copy read on its own (Nov 26): one damaged copy must not also drop the other and the tablet layout.
      const parse=(key:string)=>{try{return JSON.parse(localStorage.getItem(key)||"null")}catch{return null}};
      const own=parse(viewPrefsKey),shared=parse(screenPrefsKey);
      // The shared screen settings win; a device that has only the older per-kind copy keeps using that.
      const saved=own||shared?{...own,...shared}:null;
      /* eslint-disable react-hooks/set-state-in-effect */
      const tablet=tabletReader(navigator.maxTouchPoints,Math.min(screen.width,screen.height));
      const tabletKey=`${viewPrefsKey}:tablet-layout`;
      const tabletLayout=tablet?localStorage.getItem(tabletKey):null;
      setPageWidth(initialReaderLayout(tablet,saved?.pageWidth,tabletLayout));
      if(saved){
        if(Number.isFinite(saved.sizePreference)){userSizeRef.current=saved.sizePreference;setSizePreference(saved.sizePreference)}
        if(Number.isFinite(saved.systemSpacing))setSystemSpacing(saved.systemSpacing);
        if(Number.isFinite(own?.noteSpacing))setNoteSpacing(own.noteSpacing);
      }
      /* eslint-enable react-hooks/set-state-in-effect */
    }catch{/* Unreadable preferences fall back to the defaults. */}
    viewPrefsLoaded.current=true;
  },[viewPrefsKey]);
  /* Reading aids are this piece's own, over a default you carry between devices (lib/readingAids). The sizes above
     stay with the screen. Saved only when you change one: `aidsLoadedFor` is state, so the save below waits for the
     render that shows what was read, instead of writing the defaults over it first. */
  const aidsKind:AidsKind=unmetered?"exercise":"piece";
  const [aidsLoadedFor,setAidsLoadedFor]=useState<string|null>(null);
  const loadedAids=useRef("");
  useEffect(()=>{
    const aids=readAids(memoryId,aidsKind);
    /* eslint-disable react-hooks/set-state-in-effect */
    if(aids){setNoteDisplay(aids.noteDisplay as NoteDisplay);setAccidentals(aids.accidentals);setFingering(aids.fingering);setRhythmMode(aids.rhythmMode as RhythmMode);setNamePlace(aids.namePlace==="above"?"above":"below");setNameScope(aids.nameScope==="ledger"?"ledger":"all")}
    setAidsLoadedFor(memoryId);
    /* eslint-enable react-hooks/set-state-in-effect */
    loadedAids.current=aids?JSON.stringify(aids):"";
  },[memoryId,aidsKind]);
  useEffect(()=>{
    if(aidsLoadedFor!==memoryId)return;
    const aids:ReadingAids={noteDisplay,accidentals,fingering,rhythmMode,namePlace,nameScope},now=JSON.stringify(aids);
    if(!loadedAids.current){loadedAids.current=now;return}
    if(now===loadedAids.current)return;
    loadedAids.current=now;saveAids(memoryId,aidsKind,aids);
  },[aidsLoadedFor,memoryId,aidsKind,noteDisplay,accidentals,fingering,rhythmMode,namePlace,nameScope]);
  useEffect(()=>{
    // Only after the restore pass, or the defaults would overwrite what
    // was saved before it had a chance to load.
    if(!viewPrefsLoaded.current)return;
    try{
      localStorage.setItem(viewPrefsKey,JSON.stringify({
        sizePreference:userSizeRef.current,systemSpacing,noteSpacing,pageWidth,
      }));
      localStorage.setItem(screenPrefsKey,JSON.stringify({sizePreference:userSizeRef.current,systemSpacing,pageWidth}));
    }catch{/* Storage may be disabled. */}
  },[viewPrefsKey,sizePreference,systemSpacing,noteSpacing,pageWidth]);
  const [spreadPageCount,setSpreadPageCount]=useState(0);
  // Dec 4: while a score engraves, the page count is measured several times (3, then 5, then 4...), and the label
  // blinked through them. The label waits until the count has held for 0.6 s after loading, then follows your pages
  // live; a later change to the total (a resize, a new size) waits 0.3 s, so only the settled number is shown.
  const rawPageTotal=spreadPageCount||pageCount;
  const [shownPageTotal,setShownPageTotal]=useState<number|null>(null);
  useEffect(()=>{const id=window.setTimeout(()=>setShownPageTotal(rawPageTotal),shownPageTotal===null?600:300);return()=>window.clearTimeout(id)},[rawPageTotal,shownPageTotal]);
  const originalPageMargins=useRef<{left:number;right:number;top:number;narrow:number;bottom:number}|null>(null);
  const pageWidthRef=useRef(pageWidth);
  // True only while the score is being re-engraved for paper. A ref as well
  // as state because layoutScore() reads it synchronously, outside React.
  /** True while the PDF is being written, so the button can say so. */
  const exportingRef=useRef(false);
  const [exporting,setExporting]=useState(false);
  const pageTargetRef=useRef<number|null>(null);
  // Anything that moves the cursor (Listen, the click track, the auto drone) keeps the playing line in view
  // (useScoreFollow.tsx). The steady click has no cursor, so it never moves the score.
  const follow=useScoreFollow({
    scrollerRef:scoreScrollRef,active:playing||smartRunning,
    pageOffsets:()=>pageOffsetsRef.current,
    paged:()=>{const scroller=scoreScrollRef.current;if(!scroller)return false;if(scoreRef.current?.classList.contains("score-spread")||pageTargetRef.current!==null)return true;return pageOffsetsRef.current.some(offset=>Math.abs(offset-scroller.scrollTop)<2)},
    turnPage:index=>goToPage(index,true),
  });
  const metroTaps=useRef<number[]>([]);
  function tapTempo(){const now=performance.now();metroTaps.current=[...metroTaps.current.filter(t=>now-t<3000),now].slice(-5);const taps=metroTaps.current;if(taps.length>1)setBpm(60000/((now-taps[0])/(taps.length-1)))}
  // The bar Listen starts from, read by syncNotesAndOverlays (which runs from
  // stale closures after a re-render) to put its highlight back.
  const selectedMeasureRef=useRef<number|null>(null);selectedMeasureRef.current=selectedMeasure;
  // A bar pulse and an eighth-note pulse use different tempo units. Do not
  // apply a saved ratio from the old eighth-note interpretation to this bar.
  // Dec 6 (her note: on refresh the tempo showed 60, then jumped to 112). The shared tempo starts at 60 and is only set
  // for this piece in the effect below, after the first paint; a piece with no catalog tempo learns its printed one
  // only when the score is read. So the number stays blank until the real tempo is in.
  const [tempoKnown,setTempoKnown]=useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- follows the score finishing its load, which happens outside React
  useEffect(()=>{if(!loading)setTempoKnown(true)},[loading]);
  // eslint-disable-next-line react-hooks/exhaustive-deps, react-hooks/set-state-in-effect -- once per piece: the config fields belong to the piece id, and initializeScore is recreated every render. The tempo it sets lands in the same render as tempoKnown.
  useEffect(()=>{tempoSectionRef.current=1;initializeScore(config.pulsePerMeasure?`${id}:bar-pulse`:id,config.defaultTempo??60,config.rememberTempo!==false);setTempoKnown(config.defaultTempo!==undefined||!!config.pitches)},[id]);
  // An unmetered book has no bar lines, so there is no downbeat for the
  // metronome to lean on — a stressed beat every four clicks implies a 4/4
  // that is not there.
  useEffect(()=>{setAccent(!unmetered)},[unmetered,setAccent]);
  function cycleNoteDisplay(){setNoteDisplay(current=>current==="off"?"names":current==="names"?"solfege":"off")}
  function cycleRhythm(){setRhythmMode(current=>current==="off"?"bars":current==="bars"?"eighths":"off")}

  useEffect(()=>{record(id)},[id,record]);
  // Listen counts as playing what is on the page (Scale Studio's warm-up rotation listens for it).
  useEffect(()=>{if(playing)announcePractising()},[playing]);
  // Home's "Where you left off": the first bar on screen once scrolling or a page turn settles. A bar, which survives
  // a different screen size where a page number would not. In the two-page view a turn need not scroll at all, so the
  // first note inside the visible area is used rather than the scroll position.
  const leftOffTimer=useRef(0);
  function saveLeftOffSoon(){
    window.clearTimeout(leftOffTimer.current);
    leftOffTimer.current=window.setTimeout(()=>{
      const scroller=scoreScrollRef.current,root=scoreRef.current;if(!scroller||!root)return;
      const view=scroller.getBoundingClientRect();
      const first=[...root.querySelectorAll<SVGElement>(".vf-stavenote[data-measure]")].find(note=>{const box=note.getBoundingClientRect();return box.width>0&&box.bottom>=view.top&&box.top<=view.bottom&&box.right>=view.left&&box.left<=view.right});
      const bar=first?Number(first.dataset.measure):0;
      rememberLeftOff(bar>1?{id,bar}:{id});
    },400);
  }
  useEffect(()=>{
    const scroller=scoreScrollRef.current;if(loading||!scroller)return;
    scroller.addEventListener("scroll",saveLeftOffSoon,{passive:true});
    return()=>{window.clearTimeout(leftOffTimer.current);scroller.removeEventListener("scroll",saveLeftOffSoon)};
  },[loading,id]); // eslint-disable-line react-hooks/exhaustive-deps
  // Page turns only (not the first draw, which would forget a remembered bar before ?resume= gets there).
  useEffect(()=>{if(!loading)saveLeftOffSoon()},[pageIndex]); // eslint-disable-line react-hooks/exhaustive-deps
  // ?resume=<bar> (from Home's "Where you left off"): once the music is drawn, open at the page holding that bar.
  // Long scores draw in batches, so it waits a few seconds for the bar to appear.
  useEffect(()=>{
    if(loading)return;
    const bar=Number(new URLSearchParams(window.location.search).get("resume"));
    if(!(bar>1))return;
    let tries=0,timer=0;
    const go=()=>{
      const root=scoreRef.current,scroller=scoreScrollRef.current;
      const note=root?.querySelector<SVGGElement>(`.vf-stavenote[data-measure="${bar}"]`);
      if(!note||!scroller||!scroller.clientHeight){if(++tries<25)timer=window.setTimeout(go,200);return}
      computePages();
      const top=note.getBoundingClientRect().top-scroller.getBoundingClientRect().top+scroller.scrollTop,offsets=pageOffsetsRef.current;
      let page=0;for(let i=0;i<offsets.length;i++)if(offsets[i]<=top)page=i;
      pageTargetRef.current=offsets[page]??0;setPageIndex(page);
      scroller.scrollTo({top:offsets[page]??Math.max(0,top-24),behavior:"instant"});
    };
    timer=window.setTimeout(go,100);
    return()=>window.clearTimeout(timer);
  },[loading]); // eslint-disable-line react-hooks/exhaustive-deps

  // Re-tags every rendered note with its event index/measure/pitch (OSMD
  // gives us fresh DOM nodes with none of that whenever it re-renders) and
  // rebuilds the note-name/count/beat-stick overlays against their current
  // positions. Must be re-run any time OSMD redraws for any reason — a
  // fresh load, a zoom change, or (see the ResizeObserver effect below) its
  // own autoResize reflow — or the overlays silently go stale/empty.
  /** How many notes already carry their event index and labels. Drawing a long piece a couple of systems at a time redoes only the notes after this, not the whole score each time. */
  const labelledEvents=useRef(0);
  /** Reminder accidentals are written into the XML before engraving, so turning them on or off runs the same fresh load as opening the piece (the reading position is kept). */
  const reminderEvents=useRef<Set<number>>(new Set()),remindersOn=useRef(false),lastLoadedAsset=useRef<string|null>(null);
  /** Where each note falls in its bar, worked out once per score: which events start a beat (for the pills) and each event's beat position as text ("1", "2½"), for the tap tip. */
  const beatCache=useRef<{events:unknown;measures:unknown;starts:Set<number>;labels:Map<number,string>}|null>(null);
  function beatInfo(){
    const seq=sequenceRef.current,measures=scoreFactsRef.current?.measures;
    if(beatCache.current?.events===seq.events&&beatCache.current.measures===measures)return beatCache.current;
    const starts=new Set<number>(),labels=new Map<number,string>();
    if(!unmetered)for(let measure=1;measure<=seq.measureStarts.length;measure++){
      const start=seq.measureStarts[measure-1],end=seq.measureStarts[measure]??seq.events.length,meter=measures?.[measure-1]??{beats:4,beatType:4};
      const plan=measureBeatOffsets(seq.events.slice(start,end).map(event=>event.d),meter,seq.unitsPerBeat,measure===1);
      if(!plan)continue;
      const beats=new Set(plan.offsets),beatLength=meterBeat(meter,seq.unitsPerBeat).beatLen;let onset=0;
      for(let i=start;i<end;i++){
        if(beats.has(onset))starts.add(i);
        // Rests get their count too; a grace note takes no time, so it is named instead.
        if(seq.events[i]?.p&&!(seq.events[i].d>0))labels.set(i,zh?"装饰音":"grace note");
        if(seq.events[i]&&seq.events[i].d>0){
          const position=(onset+plan.pickup)/beatLength,whole=Math.floor(position+1e-6),part=position-whole;
          // The count as you would say it: on the 16th grid "2", "2 e", "2 +", "2 a"; a triplet note (one that moves
          // in thirds or sixths of the beat) "2 trip", "2 let"; anything else, like the inside of a sextuplet, says
          // which two 16ths it falls between ("between 2 e and 2 +"), so every note has an answer.
          const length=seq.events[i].d/beatLength,fits=(per:number)=>Math.abs(length*per-Math.round(length*per))<.02;
          const near=(value:number)=>Math.abs(value-part)<.02,beat=whole+1,sixteenth=[""," e"," +"," a"];
          let count:string;
          if(part<.02)count=`${beat}`;
          else if(part>.98)count=`${beat+1}`;
          else if([.25,.5,.75].some(near))count=`${beat}${sixteenth[Math.round(part*4)]}`;
          else if((fits(3)||fits(6))&&(near(1/3)||near(2/3)))count=`${beat}${near(1/3)?" trip":" let"}`;
          else{const low=Math.floor(part*4),high=low+1;count=zh?`${beat}${sixteenth[low]} 与 ${high===4?beat+1:`${beat}${sixteenth[high]}`} 之间`:`between ${beat}${sixteenth[low]} and ${high===4?beat+1:`${beat}${sixteenth[high]}`}`}
          labels.set(i,count);
        }
        onset+=seq.events[i]?.d??0;
      }
    }
    beatCache.current={events:seq.events,measures,starts,labels};
    return beatCache.current;
  }
  const beatStartSet=()=>beatInfo().starts;
  /** Name or solfège pills above the notes, from a bar on (or all of them). */
  function placeNameLabels(fromMeasure=1){
    const root=scoreRef.current;if(!root)return;
    const visible=overlayVisibilityRef.current,kind=visible.names?"names":visible.solfege?"solfege":null,seq=sequenceRef.current;
    if(!kind){root.querySelectorAll<HTMLElement>(".note-pill").forEach(pill=>pill.remove());return}
    placeNoteLabels(root,{kind,events:seq.events,displayPitches:config.displayPitches??seq.written,beatStarts:beatStartSet(),fromMeasure,...nameStyleRef.current});
    // Dec 6 (her note: "spread the musical notes so it can show all the note names"). After a full labelling, if
    // neighbouring names would overlap, the notes are re-engraved further apart by the room they lack, a few rounds
    // at most (spacing does not grow quite in step with the setting). Names off puts the spacing back.
    const engraver=osmdRef.current as unknown as {IncrementalRenderingActive?:boolean;IncrementalRenderingComplete?:boolean}|null;
    if(fromMeasure<=1&&engraver&&!(engraver.IncrementalRenderingActive&&!engraver.IncrementalRenderingComplete)&&labelSpacing.current<3){
      const crowded=labelCrowding(root);
      if(crowded>1.05){
        labelSpacing.current=Math.min(3,labelSpacing.current*Math.min(1.8,crowded*1.05));
        // Its own task, not an animation frame: redrawing inside a frame re-sized what the reader's resize watchers
        // follow in that same frame, and the browser reported a ResizeObserver loop.
        window.setTimeout(()=>{if(osmdRef.current){rememberPosition();layoutScore()}},0);
      }
    }
  }
  /** Just the overlays (labels, accidentals, sticks), for a toggle: no theory targets, title or drone highlight to redo. */
  function placeLabels(){
    const root=scoreRef.current;if(!root)return;
    const seq=sequenceRef.current;
    placePracticeOverlays(root,seq.events,seq.measureStarts,seq.unitsPerBeat,seq.keyAccidentals??new Set(),(config.displayPitches??seq.written),config.noteKeySignatures,unmetered,config.syllables,overlayVisibilityRef.current,scoreFactsRef.current?.measures);
    placeNameLabels();
  }
  function syncNotesAndOverlays(fromEvent=0){
    const root=scoreRef.current;
    if(!root)return;
    const seq=sequenceRef.current;
    fillMultiRests(root,osmdRef.current,seq.measureStarts,seq.events.length);
    const drawn=[...root.querySelectorAll<SVGGElement>(".vf-stavenote")];
    labelledEvents.current=drawn.length;
    drawn.forEach((node,index)=>{if(index<fromEvent)return;node.dataset.event=String(index);node.dataset.quarterBeats=String((seq.events[index]?.d??0)/seq.unitsPerBeat);node.dataset.measure=String(measureForEvent(index,seq.measureStarts));const pitch=seq.pitches[index];if(pitch)node.dataset.pitch=pitch;const beat=beatInfo().labels.get(index);if(beat)node.dataset.beat=beat;const written=(config.displayPitches??seq.written)?.[index];if(written){node.dataset.noteName=written.replace(/\d/,"");node.dataset.solfege=solfege(written);const octave=written.match(/\d/)?.[0];if(octave)node.dataset.noteOctave=octave}});
    tagReminderAccidentals(drawn,remindersOn.current?reminderEvents.current:new Set(),fromEvent);
    placePracticeOverlays(root,seq.events,seq.measureStarts,seq.unitsPerBeat,seq.keyAccidentals??new Set(),(config.displayPitches??seq.written),config.noteKeySignatures,unmetered,config.syllables,overlayVisibilityRef.current,scoreFactsRef.current?.measures,fromEvent>0?measureForEvent(fromEvent,seq.measureStarts):1);
    placeNameLabels(fromEvent>0?measureForEvent(fromEvent,seq.measureStarts):1);
    seatMeasureNumbers(root);
    addTheoryTargets(root,config.noteKeySignatures,scoreFactsRef.current,seq.measureStarts,theoryZh.current);
    updateDroneHighlight();
    markPlayStart(root,selectionRef.current?.from??null,selectionRef.current?.to??null);
    markTrickyBits(root,trickyRangesRef.current);
    // Two pages draws the title and composer inside the score. Tag them so CSS
    // can give them the page heading's fonts (Georgia title, grey system-font
    // composer), and so the composer opens the same card when there is one.
    root.querySelectorAll<SVGTextElement>("svg text").forEach(text=>{const words=text.textContent?.trim();if(words===title){text.dataset.scoreTitle="";text.textContent="";for(const part of title.split(/(\d+)/)){const span=document.createElementNS('http://www.w3.org/2000/svg','tspan');span.textContent=part;if(/^\d+$/.test(part))span.setAttribute('font-family','Times New Roman, serif');text.appendChild(span)}}else if(words===composer){text.dataset.composer="";const svg=text.ownerSVGElement;const titleText=svg?Array.from(svg.querySelectorAll<SVGTextElement>("text")).find(node=>node.textContent?.trim()===title):undefined;if(titleText){const bounds=titleText.getBBox();text.setAttribute("x",String(bounds.x+bounds.width/2));text.setAttribute("text-anchor","middle");const composerBounds=text.getBBox();text.setAttribute("y",String(bounds.y+bounds.height+composerBounds.height*1.6));}if(config.story)text.dataset.composerCard=""}});
  }
  // Dismiss an open translation when the language changes; its next tap reads the new labels.
  useEffect(()=>setTheoryTip(null),[zh]);
  // Re-label the engraved SVG when language changes, including later incremental pages.
  useEffect(()=>{const root=scoreRef.current;if(root)addTheoryTargets(root,config.noteKeySignatures,scoreFactsRef.current,sequenceRef.current.measureStarts,zh)},[zh,layoutVersion,config.noteKeySignatures]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- selection is derived from selectedMeasure and rangeEnd, which are listed; placeRangeUi is recreated every render.
  useEffect(()=>{const root=scoreRef.current;if(!root)return;markPlayStart(root,selection?.from??null,selection?.to??null);placeRangeUi()},[selectedMeasure,rangeEnd,layoutVersion]);
  const trickySignature=showTricky?pieceBits.map(bit=>bit.id).join("|"):"";
  useEffect(()=>{
    trickyRangesRef.current=showTricky?pieceBits.map(bit=>({from:bit.from,to:bit.to})):[];
    const root=scoreRef.current;if(root)markTrickyBits(root,trickyRangesRef.current);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- trickySignature stands in for pieceBits
  },[trickySignature,layoutVersion]);
  // While it plays, the start-bar tint steps aside: the moving note shows
  // where you are, and a tinted bar left behind reads as a second cursor.
  // The selection itself stays, so the next Play starts there again.
  useEffect(()=>{scoreRef.current?.classList.toggle("is-playing",playing)},[playing]);
  // A long piece: the back link and title row tucks away while you scroll
  // down through the music and comes back as soon as you scroll up (or reach
  // the top), like Safari's own toolbar. The practice controls stay.
  useEffect(()=>{
    const scroller=scoreScrollRef.current,workspace=scroller?.closest(".workspace");
    if(!scroller||!workspace)return;
    let last=scroller.scrollTop;
    // Phone only: resizing the score area makes a long piece re-measure its
    // pages, a half-second stall (Arnold's Fantasy) that a laptop's height
    // doesn't need to pay. Focus mode hides the header on any screen.
    const phone=window.matchMedia("(max-width:760px)");
    const onScroll=()=>{
      const top=scroller.scrollTop,delta=top-last;last=top;
      if(!phone.matches){workspace.classList.remove("is-tucked");return}
      if(magnifyRef.current!==1)return;
      // A page turn scrolls by itself. It is not the reader scrolling, so the bars stay as they are: folding the
      // title row mid-turn made the whole toolbar jump ("the toolbar blinks on next page", Nov 16).
      if(performance.now()<tuckHoldRef.current)return;
      if(top<40)workspace.classList.remove("is-tucked");
      else if(delta>6)workspace.classList.add("is-tucked");
      else if(delta<-6)workspace.classList.remove("is-tucked");
    };
    scroller.addEventListener("scroll",onScroll,{passive:true});
    return()=>{scroller.removeEventListener("scroll",onScroll);workspace.classList.remove("is-tucked")};
  },[]);
  // A droned note needs its own color, distinct from the coral
  // playback-highlight, or there's no visual way to tell which pitch is
  // currently sounding a drone. Re-run whenever the active drone set
  // changes (a toggle shouldn't need a full resync) and also from
  // syncNotesAndOverlays, since a fresh render/resize replaces every note
  // node OSMD drew and none of them start out tagged.
  function updateDroneHighlight(){
    const root=scoreRef.current;if(!root)return;
    root.querySelectorAll<SVGGElement>(".vf-stavenote[data-pitch]").forEach(node=>{node.classList.toggle("drone-active",drones.includes(node.dataset.pitch!))});
  }
  useEffect(updateDroneHighlight,[drones]);

  /**
   * Splits the (still-continuous, still-Endless) engraving into viewport-
   * sized "pages" purely by measuring rendered systems — no OSMD pagination
   * involved, so it works the same for a 12-scale Scale Studio sheet or a
   * two-line exercise. A system/line boundary is detected by left edge,
   * not top: measures on the same line always advance left-to-right, so
   * any measure whose left edge doesn't clear the previous one has wrapped
   * to a new line. (Top alone is unreliable — a measure with a high note's
   * ledger lines can start higher than its neighbor on the very same line,
   * which read as a false new-system break.) Systems are then packed
   * greedily into pages, closing a page as soon as the next system would
   * overflow one screenful, so a page break always lands between systems
   * rather than slicing through the middle of a scale.
   */
  function computePages(){
    const root=scoreRef.current,scroller=scoreScrollRef.current;
    if(!root||!scroller)return;
    const scrollerBox=scroller.getBoundingClientRect();
    if(root.classList.contains("score-spread")){
      const pages=[...root.querySelectorAll<SVGSVGElement>(":scope > div > svg")];
      root.dataset.oddPages=String(pages.length%2===1);
      root.dataset.singlePage=String(pages.length===1);
      setSpreadPageCount(pages.length);
      const max=Math.max(0,scroller.scrollHeight-scroller.clientHeight);
      const offsets=pages.filter((_,i)=>i%2===0).map((p,i)=>i===0?0:Math.min(max,p.getBoundingClientRect().top-scrollerBox.top+scroller.scrollTop-12));
      if(offsets.length){pageOffsetsRef.current=offsets;setPageCount(offsets.length);if(pageTargetRef.current===null)setPageIndex(pageAt(offsets,scroller.scrollTop));return}
    }
    delete root.dataset.singlePage;
    setSpreadPageCount(0);
    const measures=[...root.querySelectorAll<SVGGElement>(".vf-measure")];
    if(!measures.length){pageOffsetsRef.current=[0];setPageCount(1);return}
    const systems:{top:number;bottom:number}[]=[];let lastLeft=-Infinity;
    measures.forEach(measure=>{
      const box=measure.getBoundingClientRect(),top=box.top-scrollerBox.top+scroller.scrollTop,bottom=box.bottom-scrollerBox.top+scroller.scrollTop+24;
      if(box.left<=lastLeft||!systems.length)systems.push({top,bottom});
      else {const system=systems[systems.length-1];system.top=Math.min(system.top,top);system.bottom=Math.max(system.bottom,bottom)}
      lastLeft=box.left;
    });
    // Cut for a steady height (stablePageHeight), measured as if Safari's toolbar were showing, so the header
    // tucking away or the toolbar coming and going does not change the total after a turn.
    const pageHeight=pageHeightRef.current=stablePageHeight(pageHeightRef.current,scroller.clientWidth,scroller.clientHeight-smallViewportGap());
    const realMax=Math.max(0,scroller.scrollHeight-scroller.clientHeight);
    const offsets=pageOffsets(systems,pageHeight.height,Math.max(0,scroller.scrollHeight-pageHeight.height));
    pageOffsetsRef.current=offsets;setPageCount(offsets.length);
    if(pageTargetRef.current===null)setPageIndex(pageAt(offsets,scroller.scrollTop,realMax));
    updatePageCut();
  }
  /**
   * A page is a run of whole systems, but the view is a fixed-height window,
   * so the next page's first system used to show sliced in half at the
   * bottom. When the view sits exactly on a page start, fade the notation out
   * just above the next page instead. Free scrolling (between page starts)
   * shows everything, so nothing appears in chunks. Only the engraving is
   * masked; the paper stays white to the bottom.
   */
  function updatePageCut(){
    const root=scoreRef.current,scroller=scoreScrollRef.current;
    if(!root||!scroller)return;
    const offsets=pageOffsetsRef.current,top=scroller.scrollTop;
    const at=offsets.findIndex(offset=>Math.abs(offset-top)<2);
    const next=at>=0?offsets[at+1]:undefined;
    if(next===undefined||next-top>=scroller.clientHeight||root.classList.contains("score-spread")){delete root.dataset.pageCut;return}
    const rootTop=root.getBoundingClientRect().top-scroller.getBoundingClientRect().top+top;
    root.style.setProperty("--page-cut",`${(next-rootTop)/magnifyRef.current}px`);
    root.dataset.pageCut="true";
  }
  useEffect(()=>{
    const scroller=scoreScrollRef.current;if(!scroller)return;
    scroller.addEventListener("scroll",updatePageCut,{passive:true});
    return()=>scroller.removeEventListener("scroll",updatePageCut);
  },[]);
  function resync(fromEvent=0){syncNotesAndOverlays(fromEvent);computePages();mountMarksLayer()}
  /** Jump to the very start, in either page-turn or free-scroll mode. */
  function backToTop(){
    follow.browse();
    readerAnchor.current=null;
    setPageIndex(0);
    scoreScrollRef.current?.scrollTo({top:0,behavior:"smooth"});
  }
  /**
   * A host-owned layer pinned inside the engraving, for things the PAGE
   * wants to put on the music (Scale Studio's practice tempos) rather than
   * things the reader itself draws. It is a plain div React portals into,
   * re-appended after every engrave because OSMD clears .osmd-score's
   * children whenever it redraws. Coordinates inside it are .osmd-score's
   * own, which is the same frame the practice overlays already use.
   */
  function mountMarksLayer(){
    const root=scoreRef.current;if(!root)return;
    let layer=marksLayerRef.current;
    if(!layer){layer=document.createElement("div");layer.className="score-marks";marksLayerRef.current=layer;setMarksLayer(layer)}
    if(layer.parentElement!==root)root.appendChild(layer);
    setLayoutVersion(version=>version+1);
  }
  function rememberPosition(){
    const scroller=scoreScrollRef.current,root=scoreRef.current;if(!scroller||!root)return;
    if(scroller.scrollTop<8){readerAnchor.current=null;return}
    const top=scroller.getBoundingClientRect().top;
    // Notes are in reading order, so the first one still on screen is found
    // by halving (about ten measurements) rather than measuring every note
    // from the top, which on a long piece meant hundreds per scroll event.
    const notes=root.querySelectorAll<SVGElement>(".vf-stavenote[data-event]");
    let low=0,high=notes.length-1,found=-1;
    while(low<=high){const mid=(low+high)>>1;if(notes[mid].getBoundingClientRect().bottom>=top){found=mid;high=mid-1}else low=mid+1}
    const note=found>=0?notes[found]:null;
    if(note)readerAnchor.current={event:note.dataset.event!,offset:(note.getBoundingClientRect().top-top)/magnifyRef.current};
  }
  /** rememberPosition, once scrolling pauses, instead of on every scroll event. */
  const rememberTimer=useRef(0);
  function rememberPositionSoon(){window.clearTimeout(rememberTimer.current);rememberTimer.current=window.setTimeout(rememberPosition,150)}
  /**
   * The width and zoom layoutScore() would pick, applied BEFORE the first
   * engrave rather than only after it. Without this the initial render ran
   * at the paper's unset width and at full notation size (the `preference`
   * argument was simply left off), so every re-engrave — which in Scale
   * Studio means every settings change — produced one throwaway layout
   * around a third too big before layoutScore() corrected it. It was
   * hidden, but the hide is what the eye read as a glitch: the music
   * blanked out and snapped back at a different size. Matching the two up
   * front means the first layout is already the final one.
   */
  /** Every engrave goes through here so the articulation-spacing patch is
   *  in force for exactly the renders it should apply to. */
  function renderScore(osmd:OSMDType){
    suppressArticulationSpacing=unmetered;
    try{osmd.render()}finally{suppressArticulationSpacing=false}
    finishRenderedScore();
  }
  function finishRenderedScore(){
    if(scoreRef.current){
      reshapeSlurs(scoreRef.current);
      // Then lift only the slurs that still cut through a note (high runs, Arnold Fantasy); the rest stay as drawn.
      liftCollidingSlurs(scoreRef.current);
      // Before the words are measured: "D♭ Major" drawn with a borrowed full-width ♭ is wider than it reads.
      tightenAccidentals(scoreRef.current);
      refineDirectionWords(scoreRef.current);
      scoreRef.current.querySelectorAll<SVGTextElement>('svg text').forEach(text=>{
        if(!/^expressif et souple Solo$/i.test(text.textContent?.trim()??''))return;
        const x=Number(text.getAttribute('x')),y=Number(text.getAttribute('y')),svg=text.ownerSVGElement;
        const staves=Array.from(svg?.querySelectorAll<SVGPathElement>('.vf-measure > path:first-child')??[]).map(p=>p.getBBox()).filter(b=>b.x<=x&&b.x+b.width>=x&&b.y<y);
        const staff=staves.sort((a,b)=>b.y-a.y)[0];if(!staff)return;
        text.textContent='expressif et souple';
        const solo=text.cloneNode(false) as SVGTextElement;solo.textContent='Solo';solo.setAttribute('y',String(staff.y-24));solo.setAttribute('font-style','normal');text.parentNode?.appendChild(solo);
      });
    }
    if(scoreRef.current)spaceMetronomeMarks(scoreRef.current);
    // Words clear of rehearsal boxes first, then each ♩ = n mark goes beside
    // its own words. Mark by mark: a piece where one mark stands alone (so
    // the up-front shift is off) still gets the others tucked.
    if(scoreRef.current){clearRehearsalMarks(scoreRef.current);tuckMetronomeMarks(scoreRef.current);hideStackedMetronomeMarks(scoreRef.current);alignDynamicLines(scoreRef.current)}
  }
  function prepareLayoutBox(){
    const osmd=osmdRef.current,scroller=scoreScrollRef.current,root=scoreRef.current;
    if(!scroller)return;
    if(root?.parentElement){
      const padding=getComputedStyle(scroller);
      root.parentElement.style.setProperty("--score-layout-width",`${Math.min(pageWidthRef.current==="900"?900:Infinity,scroller.clientWidth-parseFloat(padding.paddingLeft)-parseFloat(padding.paddingRight))}px`);
    }
    const zoom=notationScale(Math.min(900,scroller.clientWidth),scroller.clientHeight,sizePreferenceRef.current);
    if(osmd)osmd.zoom=zoom;
    return zoom;
  }
  /**
   * "Fit page": a one-time action, not a mode. Finds the largest notation size at which the whole score is in view at once, in the current window and layout, and sets the Notation size slider to it. A bigger zoom wraps into more systems, so height only grows with zoom and a halving search finds the edge. A score too long to fit at a readable size is left alone, with a note saying so.
   */
  /** The largest notation size (slider units) at which the whole score is in view, or null when even the smallest does not fit. Leaves the score engraved at a trial size: callers lay it out again. */
  function fitPreference():{preference:number;capped:boolean}|null{
    const osmd=osmdRef.current,scroller=scoreScrollRef.current,root=scoreRef.current,paper=root?.parentElement;
    if(!osmd||!scroller||!root||!paper)return null;
    const style=getComputedStyle(scroller),room=scroller.clientHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)-6;
    // The paper is stretched to the window, so its own height says nothing: measure where the music ends.
    const paperBottom=parseFloat(getComputedStyle(paper).paddingBottom)||0;
    const fits=(zoom:number)=>{osmd.zoom=zoom;renderScore(osmd);return root.offsetTop+root.offsetHeight+paperBottom<=room};
    // Nov 23 (her note: Fit page came out a little different depending on the size you started from). Two causes,
    // both removed: (1) with always-shown scrollbars, a big start has a vertical scrollbar and a small one does not,
    // so every trial was laid out at a different width; the scrollbar is hidden for the search and the trial width
    // pinned to the scrollbar-free one. (2) The answer was rounded to the nearest 0.05, which could land just above
    // the largest size that fit; it now rounds down.
    const keepOverflow=scroller.style.overflowY;scroller.style.overflowY="hidden";
    try{
      const layoutWidth=Math.min(pageWidthRef.current==="900"?900:Infinity,scroller.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight));
      paper.style.setProperty("--score-layout-width",`${layoutWidth}px`);
      const perUnit=notationScale(Math.min(900,scroller.clientWidth),scroller.clientHeight,1),smallest=.5;
      if(!fits(smallest))return null;
      let low=smallest,high=3;
      for(let step=0;step<7;step++){const middle=(low+high)/2;if(fits(middle))low=middle;else high=middle}
      return {preference:Math.max(.6,Math.min(2,Math.floor(low/perUnit*20+1e-6)/20)),capped:low/perUnit>2};
    }finally{scroller.style.overflowY=keepOverflow}
  }
  /** Two-page layout: the largest notation size at which the score takes at most the two pages in view. Same search as
      fitPreference, counting engraved pages instead of measuring height. Leaves a trial engrave: callers lay out again. */
  function fitSpreadPreference():{preference:number;capped:boolean}|null{
    const osmd=osmdRef.current,scroller=scoreScrollRef.current,root=scoreRef.current;
    if(!osmd||!scroller||!root)return null;
    const style=getComputedStyle(scroller),width=scroller.clientWidth-parseFloat(style.paddingLeft)-parseFloat(style.paddingRight);
    const keepWidth=root.style.width;root.style.width=`${(width-24)/2}px`;
    const fits=(zoom:number)=>{osmd.zoom=zoom;renderScore(osmd);return (osmd.GraphicSheet?.MusicPages?.length??Infinity)<=2};
    try{
      const perUnit=notationScale(Math.min(900,scroller.clientWidth),scroller.clientHeight,1),smallest=.5;
      if(!fits(smallest))return null;
      let low=smallest,high=3;
      for(let step=0;step<7;step++){const middle=(low+high)/2;if(fits(middle))low=middle;else high=middle}
      return {preference:Math.max(.6,Math.min(2,Math.floor(low/perUnit*20+1e-6)/20)),capped:low/perUnit>2};
    }finally{root.style.width=keepWidth}
  }
  /** Phone: a short piece opens as large as it can while the whole of it is still on screen. Only ever enlarges, and is not saved. */
  function autoFitPhone(){
    const osmd=osmdRef.current;
    if(!osmd||!window.matchMedia("(max-width:760px)").matches)return;
    // Always from the reader's own size, so stepping on to a long piece after a short one goes back to normal.
    let target=userSizeRef.current;
    if(osmd.Sheet.SourceMeasures.length<=48){
      const result=fitPreference();
      if(result&&result.preference>target+.04)target=result.preference;
    }else if(target===sizePreferenceRef.current)return;
    sizePreferenceRef.current=target;setSizePreference(target);layoutScore();
  }
  function fitToPage(){
    const osmd=osmdRef.current,scroller=scoreScrollRef.current,root=scoreRef.current,paper=root?.parentElement;
    if(!osmd||!scroller||!root||!paper)return;
    const say=(note:string)=>{setFitNote(note);window.setTimeout(()=>setFitNote(""),4000)};
    // Two pages (Dec 2): fit the whole piece on the two pages in view, instead of refusing.
    const spread=pageWidthRef.current==="spread"&&scroller.clientWidth>=1000;
    if(osmd.Sheet.SourceMeasures.length>(spread?240:120))return say(spread?(zh?"太长，无法放进两页":"Too long to fit on two pages"):(zh?"太长，无法放进一页":"Too long to fit on one page"));
    const result=spread?fitSpreadPreference():fitPreference();
    if(result===null&&spread){layoutScore();return say(zh?"太长，无法放进两页":"Too long to fit on two pages")}
    if(result===null){layoutScore();return say(zh?"太长，无法放进一页":"Too long to fit on one page")}
    const {preference,capped}=result;
    userSizeRef.current=preference;
    sizePreferenceRef.current=preference;rememberPosition();setSizePreference(preference);layoutScore();
    say(capped?(zh?"已调到最大":"Set to the largest size"):"");
  }
  function layoutScore(reuseInitialRender=false){
    const osmd=osmdRef.current,scroller=scoreScrollRef.current,root=scoreRef.current;if(!osmd||!scroller||!root)return;
    const anchor=readerAnchor.current;
    const spread=pageWidthRef.current==="spread"&&scroller.clientWidth>=1000;
    setSpreadShown(spread);
    const paged=spread;
    root.classList.toggle("score-spread",spread);
    osmd.setOptions({pageFormat:paged?"A4 P":"Endless",drawTitle:!config.subtitle,drawComposer:!config.subtitle,newSystemFromXML:(lineBreak?.value??false)||unmetered});/* Exercise books only write a break where it belongs (a long tone's turnaround, a register heading; scale and key books only with Line breaks on), so theirs are always kept. Repertoire's breaks are MuseScore's layout: only with Line breaks on (Nov 25). */
    scroller.classList.toggle("spread-viewport",spread);
    const margins=originalPageMargins.current;
    if(margins){osmd.EngravingRules.PageLeftMargin=paged?8:margins.left;osmd.EngravingRules.PageRightMargin=paged?8:margins.right;osmd.EngravingRules.PageTopMargin=paged?8:margins.top;osmd.EngravingRules.PageTopMarginNarrow=paged?8:margins.narrow;osmd.EngravingRules.PageBottomMargin=paged?8:margins.bottom;}
    const padding=getComputedStyle(scroller);
    const width=scroller.clientWidth-parseFloat(padding.paddingLeft)-parseFloat(padding.paddingRight);
    if(root.parentElement)root.parentElement.style.setProperty("--score-layout-width",`${Math.min(pageWidthRef.current==="900"?900:Infinity,width)}px`);
    osmd.zoom=notationScale(Math.min(900,scroller.clientWidth),scroller.clientHeight,sizePreferenceRef.current);
    // OSMD adds the page top margin to the first system, but not to the title.
    // Offset the book's extra margin here so its title-to-music gap matches portrait;
    // subsequent pages keep their normal book margins.
    const portraitTop=margins?(osmd.EngravingRules.CompactMode?margins.narrow:margins.top):8;
    osmd.EngravingRules.TitleBottomDistance=8-(paged?8-portraitTop:0);
    osmd.EngravingRules.MinimumDistanceBetweenSystems=systemSpacingTotal();
    osmd.EngravingRules.VoiceSpacingMultiplierVexflow=noteSpacingRef.current*labelSpacing.current;
    if(unmetered)osmd.EngravingRules.RenderXMeasuresPerLineAkaSystem=0;
    const spreadWidth=width-24;
    if(spread){
      // Book pages use the available aspect ratio instead of shrinking A4 to fit height.
      const pageHeight=Math.max(100,scroller.clientHeight-48);
      osmd.EngravingRules.PageFormat.width=210;
      osmd.EngravingRules.PageFormat.height=210*pageHeight/(spreadWidth/2);
      root.style.setProperty("--book-page-ratio",`${spreadWidth/2} / ${pageHeight}`);
    }
    if(spread)root.style.width=`${spreadWidth/2}px`;else root.style.width="";
    // The first engrave already used this width, zoom, and Endless format.
    // Long scores otherwise pay for a second full SVG engrave before opening.
    if(!reuseInitialRender||spread)renderScore(osmd);
    root.style.width=spread?`${spreadWidth}px`:"";resync();
    if(spread){const offsets=pageOffsetsRef.current;scroller.scrollTop=offsets[Math.min(pageIndex,offsets.length-1)]??0;}
    else if(anchor){const node=root.querySelector<SVGElement>(`[data-event="${anchor.event}"]`);if(node)scroller.scrollTop+=node.getBoundingClientRect().top-scroller.getBoundingClientRect().top-anchor.offset*magnifyRef.current}
    else scroller.scrollTop=0;
    computePages();
  }
  useEffect(()=>{
    if(practiceEvent===undefined)return;
    const frame=requestAnimationFrame(()=>{
      const root=scoreRef.current,scroller=scoreScrollRef.current;
      const note=root?.querySelector<SVGGElement>(`.vf-stavenote[data-event="${practiceEvent}"]`);
      if(!note||!scroller||!scroller.clientHeight)return;
      const box=note.getBoundingClientRect(),viewport=scroller.getBoundingClientRect();
      if(box.top>=viewport.top+25&&box.bottom<=viewport.bottom-25)return;
      const absoluteTop=box.top-viewport.top+scroller.scrollTop;
      const offsets=pageOffsetsRef.current;
      let page=0;
      for(let i=0;i<offsets.length;i++)if(offsets[i]<=absoluteTop)page=i;
      pageTargetRef.current=offsets[page]??0;
      setPageIndex(page);
      scroller.scrollTo({top:offsets[page]??0,behavior:"instant"});
    });
    return()=>cancelAnimationFrame(frame);
  },[practiceEvent,layoutVersion]);

  /** byFollow: score following turned it, so it is not the reader browsing away from the playing line. */
  function goToPage(index:number,byFollow=false){
    if(!byFollow)follow.browse();
    const scroller=scoreScrollRef.current,offsets=pageOffsetsRef.current;
    if(!scroller||!offsets.length)return;
    const clamped=Math.max(0,Math.min(index,offsets.length-1));
    pageTargetRef.current=offsets[clamped];
    setPageIndex(clamped);
    tuckHoldRef.current=performance.now()+900; // see the tuck effect: a turn never folds or unfolds the bars
    scroller.scrollTo({top:offsets[clamped],behavior:window.matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
  }
  async function toggleFocusMode(){
    if(document.fullscreenElement){await document.exitFullscreen().catch(()=>{});setFocusMode(false);return}
    if(focusMode){setFocusMode(false);return}
    const root=scoreScrollRef.current?.closest<HTMLElement>(".app-shell");
    // Touch screens get focus mode alone: iPad Safari's full screen lays its own × over the toolbar's first buttons.
    if(root?.requestFullscreen&&!hasTouchScreen()){try{await root.requestFullscreen();setFocusMode(true)}catch{setFocusMode(true)}}
    else setFocusMode(true);
  }
  // If the OS/browser exits fullscreen on its own (Esc, a swipe gesture),
  // bring the app's own chrome back too rather than leaving the score
  // expanded with no visible way to restore it.
  useEffect(()=>{
    function onFullscreenChange(){if(!document.fullscreenElement)setFocusMode(false)}
    document.addEventListener("fullscreenchange",onFullscreenChange);
    return()=>document.removeEventListener("fullscreenchange",onFullscreenChange);
  },[]);
  // Hiding/showing the topbar+practice-bar changes .score-scroll's height,
  // not .osmd-score's width, so the width-driven ResizeObserver elsewhere
  // in this file won't catch it — recompute pages explicitly whenever
  // focus mode toggles. The class lives on <html> (not local JSX) because
  // the global nav and PracticeToolDock this also needs to hide are
  // siblings mounted outside this component's own tree (see layout.tsx).
  useEffect(()=>{
    document.documentElement.classList.toggle("score-focus-mode",focusMode);
    computePages();
    return()=>{document.documentElement.classList.remove("score-focus-mode")};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- computePages is recreated every render; this must run only when focus mode toggles.
  },[focusMode]);
  useEffect(()=>{
    function navigate(event:KeyboardEvent){
      if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
      const target=event.target as HTMLElement;
      if(target.closest?.("input,textarea,select,[contenteditable], [role=dialog]"))return;
      if(document.querySelector(".reader-settings-panel"))return;
      const direction=event.key==="ArrowRight"||event.key==="ArrowDown"?1:event.key==="ArrowLeft"||event.key==="ArrowUp"?-1:0;
      if(!direction)return;
      event.preventDefault();goToPage(pageIndex+direction);
    }
    document.addEventListener("keydown",navigate);
    return()=>document.removeEventListener("keydown",navigate);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- goToPage is recreated every render; pageIndex is the value it reads.
  },[pageIndex]);
  // Manual scrolling only updates the indicator. It never triggers a page turn.
  useEffect(()=>{
    const scroller=scoreScrollRef.current;if(!scroller)return;
    // While following a goToPage target, trust the index goToPage already
    // set rather than re-deriving it from scrollTop on every frame of the
    // smooth-scroll animation: the animation's final pixels approach the
    // target asymptotically, so several trailing frames sit fractionally
    // short of the exact offset — and pageAt's boundary math reads any of
    // those as the PREVIOUS page. A proximity check only guards the one
    // frame it runs on, not the frames after it, so it briefly overwrote
    // the correct number (turning to page 2 flashed back to 1). Instead,
    // treat "no scroll events for a beat" as the real arrival signal: keep
    // resetting a short quiet-timer on every frame while a target is set,
    // and only resume live scrollTop tracking once it fires.
    let settleTimer=0;
    const onScroll=()=>{if(pageTargetRef.current!==null){window.clearTimeout(settleTimer);settleTimer=window.setTimeout(()=>{pageTargetRef.current=null;rememberPosition()},120);return}setPageIndex(pageAt(pageOffsetsRef.current,scroller.scrollTop,scroller.scrollHeight-scroller.clientHeight));rememberPositionSoon()};
    const interrupt=()=>{window.clearTimeout(settleTimer);pageTargetRef.current=null};
    scroller.addEventListener("wheel",interrupt,{passive:true});scroller.addEventListener("touchstart",interrupt,{passive:true});
    scroller.addEventListener("scroll",onScroll,{passive:true});
    return()=>{window.clearTimeout(settleTimer);scroller.removeEventListener("scroll",onScroll);scroller.removeEventListener("wheel",interrupt);scroller.removeEventListener("touchstart",interrupt)};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- listeners are added once and read refs; rememberPosition is recreated every render.
  },[]);

  // Keep engraving width fixed while magnifying; preserve the point under the gesture.
  const magnifyRef=useRef(magnify);
  function applyMagnify(value:number,x:number,y:number,dx=0,dy=0){
    const el=scoreScrollRef.current,paper=scoreRef.current?.parentElement;if(!el||!paper)return;
    // Dec 7 (her phone note: pinching the page smaller left it as a half-width strip on grey, with the title smeared
    // across the gap). Pinch only enlarges: 1 is the page fitted to the window, the smallest it gets.
    const next=Math.max(1,Math.min(3,value)),old=magnifyRef.current;
    follow.browse();
    const box=paper.getBoundingClientRect();
    // Anchor to the paper, including its inset in the scroller. Moving the
    // midpoint pans the same musical point along with the fingers.
    const left=el.scrollLeft+(x-dx-box.left)*(next/old-1)-dx;
    const top=el.scrollTop+(y-dy-box.top)*(next/old-1)-dy;
    magnifyRef.current=next;
    el.closest<HTMLElement>(".restored-reader")?.style.setProperty("--viewer-magnify",String(next));
    el.scrollLeft=left;el.scrollTop=top;
  }
  function zoomAnnotations(value:number,x:number,y:number){
    applyMagnify(value,x,y);setMagnify(magnifyRef.current);
  }
  useEffect(()=>{magnifyRef.current=magnify},[magnify]);
  useEffect(()=>{
    const el=scoreScrollRef.current;if(!el)return;
    let touchDistance=0,touchZoom=1,gestureZoom=1,midX=0,midY=0,commit=0;
    const settle=()=>{window.clearTimeout(commit);setMagnify(magnifyRef.current);rememberPosition()};
    function wheel(e:WheelEvent){
      if(!e.ctrlKey)return;e.preventDefault();
      if(el?.querySelector('.annotation-layer[data-drawing="true"]'))return;
      applyMagnify(magnifyRef.current*Math.exp(-e.deltaY*.008),e.clientX,e.clientY);
      window.clearTimeout(commit);commit=window.setTimeout(settle,140);
    }
    function start(e:TouchEvent){
      if(annotatingRef.current||e.touches.length!==2)return;e.preventDefault();
      const [a,b]=[e.touches[0],e.touches[1]];
      touchDistance=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);touchZoom=magnifyRef.current;
      midX=(a.clientX+b.clientX)/2;midY=(a.clientY+b.clientY)/2;
    }
    function move(e:TouchEvent){
      if(annotatingRef.current||e.touches.length!==2||!touchDistance)return;e.preventDefault();
      const [a,b]=[e.touches[0],e.touches[1]],x=(a.clientX+b.clientX)/2,y=(a.clientY+b.clientY)/2;
      applyMagnify(touchZoom*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/touchDistance,x,y,x-midX,y-midY);
      midX=x;midY=y;
    }
    function end(){if(touchDistance){touchDistance=0;settle()}}
    function gestureStart(e:Event){e.preventDefault();if(annotatingRef.current)return;gestureZoom=magnifyRef.current}
    function gestureChange(e:Event){e.preventDefault();if(annotatingRef.current||touchDistance)return;const g=e as Event&{scale:number;clientX:number;clientY:number};applyMagnify(gestureZoom*g.scale,g.clientX,g.clientY)}
    function gestureEnd(){if(!annotatingRef.current)settle()}
    el.addEventListener("wheel",wheel,{passive:false});el.addEventListener("touchstart",start,{passive:false});el.addEventListener("touchmove",move,{passive:false});el.addEventListener("touchend",end);el.addEventListener("touchcancel",end);el.addEventListener("gesturestart",gestureStart,{passive:false});el.addEventListener("gesturechange",gestureChange,{passive:false});el.addEventListener("gestureend",gestureEnd);
    return()=>{window.clearTimeout(commit);el.removeEventListener("wheel",wheel);el.removeEventListener("touchstart",start);el.removeEventListener("touchmove",move);el.removeEventListener("touchend",end);el.removeEventListener("touchcancel",end);el.removeEventListener("gesturestart",gestureStart);el.removeEventListener("gesturechange",gestureChange);el.removeEventListener("gestureend",gestureEnd)};
  // eslint-disable-next-line react-hooks/exhaustive-deps -- added once; applyMagnify only uses refs, a state setter and the memoised follow.browse.
  },[]);

  useEffect(()=>{let mounted=true;let backgroundTimer=0;const openedAt=performance.now();const reminders=accidentals;
  // Same piece, different setting: keep the reading position, which means drawing it in one go (an incremental draw would not have reached the place yet).
  const resume=osmdRef.current&&lastLoadedAsset.current===asset;lastLoadedAsset.current=asset;if(resume)rememberPosition(); async function load(){ try { if(unmetered&&!asset.includes("<note>")){scoreRef.current?.replaceChildren();osmdRef.current=null;setLoading(false);return;} holdOldEngraving(); setLoading(true); const {OpenSheetMusicDisplay,VexFlowConverter,AccidentalCalculator,MusicSheetCalculator,MusicSystemBuilder}=await import("opensheetmusicdisplay");installGhostNoteFix(VexFlowConverter);installCourtesyKeyFix(MusicSystemBuilder);setCourtesyKeys(!config.noCourtesyKeys);installRowBalance(MusicSystemBuilder);setRowBalance(!!config.balanceRows);installReminderAccidentalFix(AccidentalCalculator,MusicSheetCalculator);setReminderAccidentals(reminders);remindersOn.current=reminders; if(!mounted||!scoreRef.current)return; scoreRef.current.replaceChildren(); const osmd=new OpenSheetMusicDisplay(scoreRef.current,{backend:"svg",autoResize:false,drawTitle:!config.subtitle,drawComposer:!config.subtitle,drawingParameters:"compacttight"}); osmd.setOptions({pageFormat:"Endless",drawMeasureNumbers:true,drawPartNames:false,drawMetronomeMarks:true,newSystemFromXML:(lineBreak?.value??false)||unmetered}); applySlurRules(osmd); osmd.EngravingRules.RenderRehearsalMarks=!config.hideRehearsalMarks; /* Chord symbols stay in the MusicXML (for a future accompaniment) but are never drawn. OSMD builds them inside load(), so this has to be set first. */ osmd.EngravingRules.RenderChordSymbols=false; if(unmetered)osmd.EngravingRules.MeasureRightMargin=2; /* A multi-bar rest is drawn only where the MusicXML asks for one (<multiple-rest>, Dec 2: Aquarium bars 9 to 12), never made up from plain rest bars. Notes are matched to the event list by drawing order and the folded bars draw no notes, so fillMultiRests puts one invisible stand-in per folded event inside the rest's drawing (without it, every later note shifted, Nov). */ osmd.EngravingRules.StretchLastSystemLine=!!config.stretchLastLine; osmd.EngravingRules.RenderMultipleRestMeasures=true; osmd.EngravingRules.AutoGenerateMultipleRestMeasuresFromRestMeasures=false; osmd.OnXMLRead = original=>{const xml=transposeForReader(original,transposition);guideXml.current=xml;scoreFactsRef.current=readScoreFacts(xml,{openingTempo:config.pulsePerMeasure?undefined:config.defaultTempo});
        // The page's own opening mark wins over the catalog's suggestion (69,
        // not the uploader's rounded 70), counted in the mark's beat.
        // Only on the piece's first draw: redrawing the same piece (accidentals, layout) must not reset the tempo you set.
        const opening=scoreFactsRef.current.tempos[0];if(opening&&!resume)initializeScore(id,opening.quarter/opening.beat,config.rememberTempo!==false);
        reminderEvents.current=new Set();
        /* A moved key is said under the title, where the composer is engraved. */return prepareScore(xml,title,transposition.semitones||transposition.octave?`${composer} · ${zh?`已移调：${moveName(transposition,true)}`:`transposed ${moveName(transposition).toLowerCase()}`}`:composer,reminders?indexes=>{reminderEvents.current=new Set(indexes)}:undefined)}; await osmd.load(asset,title); if(!mounted||!scoreRef.current)return;
      // Measure count tracks engraving cost better than XML byte size: a
      // verbose short file is still quick, while a long score needs feedback.
      const longScore=osmd.Sheet.SourceMeasures.length>=80;
      if(longScore){
        setShowSpinner(true);
        // Give the browser one paint before synchronous SVG engraving starts.
        await new Promise<void>(resolve=>requestAnimationFrame(()=>window.setTimeout(resolve,0)));
        if(!mounted||!scoreRef.current)return;
      }
      // One line for "Allegro assai ♩ = 144" instead of two; see tuckMetronomeMarks.
      osmd.EngravingRules.MetronomeMarkYShift=scoreFactsRef.current?.tempoWordsWithMetronome?METRONOME_TUCK_SHIFT:-1;
      // React's Strict Mode runs this whole effect twice in dev (mount,
      // cleanup, mount again) to surface exactly this kind of bug: without
      // re-checking `mounted` after every await, a stale first run and the
      // real second run were both landing in the same container — each one
      // individually correct, but their note-tagging/overlay calls
      // interleaving mid-flight, which is what produced measures with
      // extra/misplaced beat-sticks (right on first load, never on a later
      // resize, since by then only one run was ever still in flight).
      // User-adjustable (Score settings > System spacing); systemSpacingRef
      // starts at 12 (standard engraving density) and layoutScore() re-
      // applies it on every relayout, so changing the setting takes effect.
      originalPageMargins.current={left:osmd.EngravingRules.PageLeftMargin,right:osmd.EngravingRules.PageRightMargin,top:osmd.EngravingRules.PageTopMargin,narrow:osmd.EngravingRules.PageTopMarginNarrow,bottom:osmd.EngravingRules.PageBottomMargin};
      osmd.EngravingRules.TitleBottomDistance=8;
    osmd.EngravingRules.MinimumDistanceBetweenSystems=systemSpacingTotal();
      osmd.EngravingRules.VoiceSpacingMultiplierVexflow=noteSpacingRef.current*labelSpacing.current;
      // Scale Studio's invisible measures end in a repeat barline every
      // couple of beats — with the default 0 margin, the last note before
      // it was rendering flush against the barline. This is a general
      // per-measure margin, but it only becomes visible where a visible
      // barline actually sits close to the last note, which in practice is
      // just these repeat endings.
      osmd.EngravingRules.MeasureRightMargin=0.6;
      let suppressCourtesySignatures=()=>{};
      if(unmetered){
        suppressCourtesySignatures=applyExerciseRules(osmd);
        suppressCourtesySignatures();
      }
      // AFTER load, never before: osmd.load() resets zoom to 1, which is
      // what made the first engrave of every re-render land a third too
      // large before layoutScore() pulled it back.
      osmd.zoom=prepareLayoutBox()??osmd.zoom;
      patchArticulationSpacing(osmd);
      patchTieShape(osmd);
      const initialWidth=scoreScrollRef.current?.clientWidth;
      // Long scores show their first full screen while OSMD draws the
      // rest in later browser tasks. Spread mode needs complete page layout.
      const incremental=longScore&&!(resume&&readerAnchor.current)&&!(pageWidthRef.current==="spread"&&(initialWidth??0)>=1000);
      // Nov 23 ("a glitch of a smaller page scale to a big"): on a phone a short score is engraved once at the
      // reader's size, then autoFitPhone() below grows it to fill the screen. Both were visible, so the music
      // jumped. The first pass is now kept hidden until the fitted one is in place.
      const hideFirstPass=!incremental&&!resume&&window.matchMedia("(max-width:760px)").matches;
      if(hideFirstPass&&scoreRef.current)scoreRef.current.style.visibility="hidden";
      const revealScore=()=>{if(scoreRef.current)scoreRef.current.style.visibility=""};
      if(incremental)osmd.renderNext({systems:2});else renderScore(osmd);
      // Ties may only exist once the first engrave has run; patch then and redraw once.
      const tiesPatched=patchTieShape(osmd),tupletsPatched=patchTupletPlacement(osmd),stemsPatched=patchStemLengths(osmd);
      if(tiesPatched||tupletsPatched||stemsPatched){
        if(incremental){osmd.resetIncrementalRendering();osmd.renderNext({systems:2})}
        else renderScore(osmd);
      }
      // Nov 30 (her note: two rows at a time): fill the whole screen before anything shows, then finish it once.
      if(incremental){
        const bottom=()=>scoreRef.current?.getBoundingClientRect().bottom??Infinity,screen=scoreScrollRef.current?.getBoundingClientRect().bottom??0;
        for(let i=0;i<8&&!osmd.IncrementalRenderingComplete&&bottom()<screen;i++)osmd.renderNext({systems:SYSTEMS_PER_BATCH});
        finishRenderedScore();
      }
      osmdRef.current=osmd; if(!config.pitches)sequenceRef.current={...deriveScoreEvents(osmd,config.sempreStaccatoFromMeasure),keyAccidentals:new Set()};
      // Independent of whether the note sequence itself is auto-derived or
      // hand-authored — the key signature always comes straight from OSMD,
      // so even Mystery of Love (predates deriveScoreEvents, passes its
      // pitches/events by hand) gets this right rather than losing it.
      sequenceRef.current.keyAccidentals=resolveKeyAccidentals(osmd);
      applySectionMeter(selectedMeasureRef.current??1);
      // A tick of delay before the first sync, same as the zoom effect below
      // already does — osmd.render() returning doesn't guarantee the SVG's
      // layout is fully settled yet, and measuring note positions one frame
      // too early is exactly what produced extra/misplaced beat-sticks on
      // first load (measures' note x-coordinates would shift slightly after
      // this point, but nothing re-measured them).
      window.setTimeout(async ()=>{
        if(!mounted)return;
        layoutScore(scoreScrollRef.current?.clientWidth===initialWidth);
        // Rebalancing happens HERE, not straight after the first render:
        // at render time the score element has not been laid out at its
        // real width yet, so OSMD had wrapped at one measure per line and
        // every capacity measured off that was nonsense. layoutScore() has
        // re-rendered at the true width by this point.
        if(unmetered&&scoreRef.current&&asset.includes('<print new-system="yes"/>')){
          const nodes=[...scoreRef.current.querySelectorAll<SVGGElement>(".vf-measure")];
          const boxes=nodes.map(node=>node.getBoundingClientRect());
          // A measure's bbox top moves with how high its notes reach (see
          // computePages), so measures sharing a system do not share a
          // top. The left edge resetting to the margin is the reliable
          // "new system" signal.
          let systemMeasures=boxes.length?1:0;
          for(let index=1;index<boxes.length&&boxes[index].left>boxes[0].left+4;index++)systemMeasures++;
          const noteCapacity=nodes.slice(0,systemMeasures).reduce((sum,node)=>sum+node.querySelectorAll(".vf-stavenote").length,0);
          // 4, not 8: Held notes has one note a bar, so a line holds 4 or 5 (Nov 25: its register breaks left a 2-bar line).
          const balanced=noteCapacity>=4?balanceSystemBreaks(asset,noteCapacity):asset;
          if(balanced!==asset){
            await osmd.load(balanced,title);
            if(!mounted||!scoreRef.current)return;
            suppressCourtesySignatures();
            osmd.zoom=prepareLayoutBox()??osmd.zoom;
            renderScore(osmd);
            if(!config.pitches)sequenceRef.current={...deriveScoreEvents(osmd,config.sempreStaccatoFromMeasure),keyAccidentals:sequenceRef.current.keyAccidentals};
            layoutScore();
          }
        }
        setLoading(false);
        if(!resume&&!incremental)window.requestAnimationFrame(()=>{try{if(mounted&&osmdRef.current===osmd)autoFitPhone()}finally{revealScore()}});
        else revealScore();
        if(incremental&&osmd.IncrementalRenderingActive){
          let lastFinish=performance.now();
          const drawMore=()=>{
            if(!mounted||osmdRef.current!==osmd||!osmd.IncrementalRenderingActive||osmd.IncrementalRenderingComplete)return;
            // You did something (tap, key, wheel, Back): let it finish first. A route change is a React transition
            // that yields every few ms, and each yield used to let another chunk in, so Back took 2 to 3 s.
            // The tap that opened the piece doesn't count. Nor does scrolling up to the last drawn line: the next rows
            // are what you are waiting for (only until a screen is ready below, so Back still gets its turn).
            const scroller=scoreScrollRef.current,ends=scoreRef.current?.getBoundingClientRect().bottom??0;
            const atEdge=!!scroller&&scroller.scrollTop>8&&ends-scroller.getBoundingClientRect().bottom<scroller.clientHeight/2;
            if(!atEdge&&lastInputAt>openedAt&&performance.now()-lastInputAt<800){backgroundTimer=window.setTimeout(drawMore,200);return}
            // Nov 23 (Taffanel froze Back while drawing): the finishing passes (slurs, words, metronome marks)
            // walk the whole score drawn so far, so running them after every batch grew to ~0.4 s a chunk
            // and the page never had a free moment. Now they run every 2 s and once at the end (or at once
            // when you have scrolled to them); the other systems drawn in between are below the fold.
            try{osmd.renderNext({systems:SYSTEMS_PER_BATCH});
              // Notes, overlays and the page's own pills (Scale Studio) all re-measure the whole score, so they
              // follow the same 2 s beat; only the page count stays current every chunk.
              if(osmd.IncrementalRenderingComplete||atEdge||performance.now()-lastFinish>2000){finishRenderedScore();lastFinish=performance.now();
                // Dec 6 (her phone note: note names skipped the first bars, two sat up by the section title). Each pass
                // relabels only the newly drawn bars, but the finishing passes can move lines already drawn (section
                // titles, the page's tempo pills, a refit), leaving their names where the notes used to be. The last
                // pass relabels the whole score once.
                resync(osmd.IncrementalRenderingComplete?0:labelledEvents.current)}
              else computePages();}
            catch(error){setError(!zh&&error instanceof Error?error.message:t.scoreViewer.engravingFailed);return}
            // A short breath between chunks, so a tap (Back, Listen) is handled at once rather than queued behind drawing.
            if(!osmd.IncrementalRenderingComplete)backgroundTimer=window.setTimeout(drawMore,30);
          };
          requestAnimationFrame(()=>{backgroundTimer=window.setTimeout(drawMore,0)});
        }
      },0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reloads only when the music itself changes (asset, accidentals, transposition); the rest is fixed per piece, read through refs, or kept current by the effects below.
      } catch(e){setError(!zh&&e instanceof Error?e.message:t.scoreViewer.engravingFailed);setLoading(false);} } load(); return()=>{mounted=false;window.clearTimeout(backgroundTimer)};},[asset,accidentals,transposition.semitones,transposition.octave]);
  useEffect(()=>{const root=scoreRef.current;if(!root)return;root.dataset.noteDisplay=noteDisplay;root.classList.toggle("show-accidentals",accidentals);root.dataset.rhythm=activeRhythmMode;root.dataset.tonguing=tonguing?"on":"off";
    const next={names:noteDisplay==="names",solfege:noteDisplay==="solfege",accidentals,tonguing,sticks:activeRhythmMode!=="off",eighths:activeRhythmMode==="eighths"};
    const previous=overlayVisibilityRef.current;
    overlayVisibilityRef.current=next;
    // Turning a row on now has to build it, since it is no longer built
    // upfront and hidden with CSS.
    const changed=(Object.keys(next) as (keyof OverlayVisibility)[]).some(key=>next[key]!==previous[key]);
    // Labels on every note need room between the notes; ledger-line labels alone do not.
    const wants=(next.names||next.solfege)&&nameScope==="all",room=wants?Math.max(1.2,labelSpacing.current):1;
    if(room!==labelSpacing.current){labelSpacing.current=room;if(!loading&&osmdRef.current){rememberPosition();layoutScore()}}
  // eslint-disable-next-line react-hooks/exhaustive-deps -- nameScope has its own effect below ([namePlace,nameScope]); layoutScore and placeLabels are that render's.
    if(changed&&!loading&&osmdRef.current)placeLabels();},[noteDisplay,accidentals,activeRhythmMode,tonguing,loading]);
  // Placement or which notes: redo the labels, re-engraving only when the room between the notes changes.
  useEffect(()=>{
    if(loading||!osmdRef.current||noteDisplay==="off")return;
    const room=nameScope==="all"?Math.max(1.2,labelSpacing.current):1;
    if(room!==labelSpacing.current){labelSpacing.current=room;rememberPosition();layoutScore()}else placeNameLabels();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reacts to these two settings only
  },[namePlace,nameScope]);
  // The spinner announces a real wait, not the ~150ms a re-engrave takes
  // after a settings change. Flashing it on every click was half of what
  // made changing a scale feel glitchy: spinner in, spinner out, before
  // you had finished reading the word. It only appears if the engrave is
  // genuinely slow — a first load, or a very large book.
  const [showSpinner,setShowSpinner]=useState(false);
  useEffect(()=>{
    if(!loading){setShowSpinner(false);return}
    const timer=window.setTimeout(()=>setShowSpinner(true),450);
    return()=>window.clearTimeout(timer);
  },[loading]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- each runs when its own setting changes, so it calls that render's layoutScore, which is current.
  useEffect(()=>{sizePreferenceRef.current=sizePreference;rememberPosition();layoutScore()},[sizePreference]);
  // Restore defaults asks for this after its own state lands, so the phone's short-piece fit runs from the default size.
  const [refitAsk,setRefitAsk]=useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs only when Restore asks
  useEffect(()=>{if(refitAsk)autoFitPhone()},[refitAsk]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- each runs when its own setting changes, so it calls that render's layoutScore, which is current.
  useEffect(()=>{pageWidthRef.current=pageWidth;rememberPosition();layoutScore()},[pageWidth]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- each runs when its own setting changes, so it calls that render's layoutScore, which is current.
  useEffect(()=>{systemSpacingRef.current=systemSpacing;rememberPosition();layoutScore()},[systemSpacing]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- each runs when its own setting changes, so it calls that render's layoutScore, which is current.
  useEffect(()=>{extraSystemSpacingRef.current=extraSystemSpacing;rememberPosition();layoutScore()},[extraSystemSpacing]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- each runs when its own setting changes, so it calls that render's layoutScore, which is current.
  useEffect(()=>{noteSpacingRef.current=noteSpacing;rememberPosition();layoutScore()},[noteSpacing]);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs on a zoom change with that render's computePages.
  useEffect(()=>{if(osmdRef.current)computePages()},[magnify]);
  // The resize observer below is set up once, so it calls the latest layout functions through this ref. It used to keep
  // the first render's, which read the first render's lineBreak: after a resize, "Start on a new line" in Scale Studio
  // and Long tones fell back to "Continue from previous" (24 lines became 20 at 1100px; Nov 20).
  const layoutLatest=useRef({layoutScore,computePages});
  layoutLatest.current={layoutScore,computePages};
  useEffect(()=>{
    const scroller=scoreScrollRef.current;if(!scroller)return;
    let timer=0,lastWidth=scroller.clientWidth,lastHeight=scroller.clientHeight;
    const observer=new ResizeObserver(()=>{
      const {clientWidth:width,clientHeight:height}=scroller;
      if(width===lastWidth&&height===lastHeight)return;
      const widthChanged=width!==lastWidth;lastWidth=width;lastHeight=height;window.clearTimeout(timer);
      timer=window.setTimeout(()=>{if(widthChanged||(pageWidthRef.current==="spread"&&scroller.clientWidth>=1000))layoutLatest.current.layoutScore();else layoutLatest.current.computePages()},180);
    });observer.observe(scroller);
    return()=>{window.clearTimeout(timer);observer.disconnect()};
  },[]);
  // Playback shares the studio's one AudioContext with the metronome, so the
  // beat grid handed to it is on the same clock. It is not ours to close:
  // leaving the page stops our notes and hands the metronome back.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- unmount-only cleanup; alignMetronome is setGrid and stopMetro calls setMetro (PracticeAudio.tsx), state setters, so the first render's copies do the same.
  useEffect(()=>()=>{playbackTimers.current.forEach(window.clearTimeout);playbackNodes.current.forEach(o=>{try{o.stop()}catch{/* ended */}});smartTimers.current.forEach(window.clearTimeout);smartNodes.current.forEach(o=>{try{o.stop()}catch{/* ended */}});alignMetronome(null);/* The metronome lives in the studio-wide audio engine, so leaving the music has to stop it. */stopMetro()},[]);
  const audio=getAudio;
  // Report real tempo CHANGES only. This effect also re-runs whenever the
  // onTempoChange callback's identity changes, which happens every time the
  // host switches which exercise is active — and firing there re-reported
  // the transport's unchanged tempo, stamping it onto whichever exercise
  // had just been selected. That is what silently reset every practice
  // tempo to 60: typing into one mark selected that exercise, and the
  // re-fire wrote the transport's 60 straight back over it.
  useEffect(()=>{
    if(reportTempo.current===null){reportTempo.current=bpm;return}
    if(reportTempo.current===bpm)return;
    reportTempo.current=bpm;
    onTempoChange?.(bpm);
  },[bpm,onTempoChange]);
  useEffect(()=>{
    if(skipTempoReschedule.current){skipTempoReschedule.current=false;return}
    if(!playing)return;
    const pos=playbackPosition.current;
    if(!pos)return;
    const elapsedMs=(audio().currentTime-pos.audioStart)*1000,seq=sequenceRef.current;
    let cursor=0,fromIndex=seq.events.length;
    // The next note not yet sounding, by the real schedule (which already
    // bends through an accel. or rit.); smart drone keeps no schedule, so it
    // counts at the steady speed.
    const upcoming=cursorBeats.current.find(beat=>beat.at>audio().currentTime+.005);
    if(resumeSectionAt.current!==null){fromIndex=resumeSectionAt.current;resumeSectionAt.current=null}
    else if(cursorBeats.current.length)fromIndex=upcoming?upcoming.index:seq.events.length;
    else for(let i=pos.from;i<seq.events.length;i++){if(cursor>elapsedMs){fromIndex=i;break}cursor+=seq.events[i].d*pos.unit}
    playbackTimers.current.forEach(window.clearTimeout);
    playbackTimers.current=[];
    if(smartMode.current||playbackAccompaniment.current!=="off"){playbackNodes.current.forEach(o=>{try{o.stop()}catch{/* Already ended. */}});playbackNodes.current=[]}
    scheduleNotes(fromIndex,false);
    // Deliberately excludes `playing`: togglePlayback already calls
    // scheduleNotes directly when Play is pressed, so reacting to `playing`
    // here too would double-schedule every note the instant it flips true.
    // The note already sounding when bpm changes rings out untouched (its
    // oscillator is already committed to the audio graph); only notes from
    // fromIndex onward pick up the new tempo.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[bpm]);
  useEffect(()=>{
    if(!smartRunning||smartLastBpm.current===bpm)return;
    scheduleAutoDrone(smartEventRef.current??sequenceRef.current.measureStarts[(selectedMeasure??defaultStartMeasure())-1]??0,false);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- scheduleAutoDrone is recreated every render; reschedule only when the tempo or the auto drone changes.
  },[bpm,smartRunning]);
  /**
   * A light electric-piano voice. The old sine wave with continuous vibrato
   * sounded synthetic, while the first piano replacement stacked too many
   * harmonics and became heavy in fast passages. This uses a clean sine
   * fundamental, one quiet overtone and a short release. It remains fully
   * scheduled on the AudioContext clock, so changing the timbre does not
   * change rhythm, ties, articulation or playback highlighting.
   */
  function pianoTone(pitch:string,start:number,duration:number,peakGain=.075,connected=false,dynamics:DynamicPoint[]=[],connectNext=false){
    if(clickTrackRef.current)return;
    const match=pitch.match(/^([A-G][♯♭]?)(\d)$/);if(!match)return;
    const c=audio(),frequency=pitchFrequency(match[1],+match[2]),master=c.createGain(),level=peakGain*4;
    const envelope=voiceEnvelope(duration,level,connected,connectNext),stopAt=start+envelope.stop;
    for(const point of envelope.points){
      const at=start+point.at;
      if(point.ramp==='set')master.gain.setValueAtTime(point.level,at);
      else if(point.ramp==='linear')master.gain.linearRampToValueAtTime(point.level,at);
      else master.gain.exponentialRampToValueAtTime(point.level,at);
    }
    const expression=c.createGain();
    expression.gain.setValueAtTime(1,start);
    const initial=dynamics[0]?.level??1;
    for(const point of dynamics){expression.gain.linearRampToValueAtTime(Math.max(.001,point.level/initial),start+Math.min(duration,point.at));if(point.at>=duration)break}
    master.connect(expression).connect(c.destination);
    const partials:[[number,number],[number,number]]=[[1,1],[2,.12]];
    partials.forEach(([multiple,partialLevel],index)=>{
      const oscillator=c.createOscillator(),color=c.createGain();
      oscillator.type="sine";oscillator.frequency.setValueAtTime(frequency*multiple,start);
      color.gain.setValueAtTime(partialLevel,start);
      color.gain.exponentialRampToValueAtTime(Math.max(.001,partialLevel*(index ? .3 : 1)),Math.min(stopAt-.01,start+(index ? .09 : .45)));
      oscillator.connect(color).connect(master);oscillator.start(start);oscillator.stop(stopAt);playbackNodes.current.push(oscillator);
    });
  }
  /** keepClickTrack: stopping only to restart the click track elsewhere, so it stays a click track and the metronome keeps running. */
  function stopPlayback(keepClickTrack=false){
    // Stopped: the tempo shows the number you started with again, not the last section's (so + and − work from it).
    if(!keepClickTrack&&startTempo.current){const start=startTempo.current;startTempo.current=null;setPlaybackBpm(start.bpm,start.reference)}
    rangePlay.current=null;setRangeMode(null);if(!smartRunning)setCountBeat(null);playbackTimers.current.forEach(window.clearTimeout);playbackTimers.current=[];playbackNodes.current.forEach(o=>{try{o.stop()}catch{/* Already-ended notes need no further cleanup. */}});playbackNodes.current=[];playbackPosition.current=null;
    // A metronome that was clicking along stops with the music instead of
    // bursting into a free-running click; the next Listen (or the
    // Metronome button) brings it back.
    if(keepClickTrack){/* the restart realigns the metronome (and rebooks a drone riding it) */}
    else if(clickTrackRef.current){clickTrackRef.current=false;setClickTrack(false);alignMetronome(null);stopMetro();setTrackDroneOn(false)}
    else if(!smartRunning)alignMetronome(metro?{time:0,beatSeconds:1,beatInBar:0,beatsPerBar:1,hold:true}:null);
    setPlaying(false);setPlayingFrom(null);setPlayingEvent(null)}
  // Saved choices live in localStorage, readable only after hydration.
  useEffect(()=>{
    let value:1|2|3|4=1,steady=false;
    // Both choices in the metronome menu are yours everywhere (decided October 21, 2026); a subdivision used to be kept per piece.
    steady=true;try{const saved=Number(localStorage.getItem("cookie:reader-click-subdivision"));value=saved===2||saved===3||saved===4?saved:1;steady=localStorage.getItem("cookie:reader-metronome-follow")!=="1"}catch{/* defaults */}
    subdivisionRef.current=value;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSubdivisionState(value);setSteadyState(steady);
    // The studio-wide setting (Settings > Drone) wins; before it is set, what this piece last used, then its default.
    try{const mode=readDroneMode()??localStorage.getItem(`cookie:reader-drone-mode:${memoryId}`);if(mode==="tap"||mode==="auto")setDroneModeState(mode)}catch{/* default */}
  },[memoryId]);
  const applyDroneMode=(mode:"tap"|"auto")=>{if(smartRunning)stopAutoDrone();if(trackDroneRef.current)setTrackDroneOn(false);if(mode==="auto"){stopAllDrones();setDroneArmed(false)}setDroneModeState(mode)};
  const applyDroneModeRef=useRef(applyDroneMode);
  useEffect(()=>{applyDroneModeRef.current=applyDroneMode});
  // Settings (or the Drone ▾) changed it: follow along here too.
  useEffect(()=>onDroneMode(mode=>applyDroneModeRef.current(mode)),[]);
  const setDroneMode=(mode:"tap"|"auto")=>saveDroneMode(mode);
  const setSubdivision=(value:1|2|3|4)=>{subdivisionRef.current=value;setSubdivisionState(value);try{localStorage.setItem("cookie:reader-click-subdivision",String(value))}catch{/* this visit only */}};
  // Plain steady click by default (you practise however you like); following the score is the opt-in.
  const setSteady=(on:boolean)=>{setSteadyState(on);try{localStorage.setItem("cookie:reader-metronome-follow",on?"0":"1")}catch{/* this visit only */}};
  /** The Metronome button: during Listen it clicks along (as before); on its own it starts or stops the click track. */
  function toggleClickTrack(){
    if(steadyClick&&!playing){
      if(!metro)setBeats(scoreFactsRef.current?.measures[(selectedMeasure??1)-1]?.beats??4);
      if(metroHeld)alignMetronome(null);else toggleMetro();return}
    if(playing&&!clickTrackRef.current){if(metroHeld)alignMetronome(null);else toggleMetro();return}
    if(clickTrackRef.current){if(playingEvent!==null)playheadRef.current=playingEvent;stopPlayback();return}
    if(smartRunning)stopAutoDrone();
    clickTrackRef.current=true;setClickTrack(true);countInPending.current=true;
    if(!metro)toggleMetro();
    void togglePlayback(false);
  }
  function clearAutoDroneSchedule(){
    smartTimers.current.forEach(window.clearTimeout);smartTimers.current=[];
    smartNodes.current.forEach(node=>{try{node.stop()}catch{/* Already ended. */}});smartNodes.current=[];
    smartCursorBeats.current=[];
  }
  function stopAutoDrone(){
    clearAutoDroneSchedule();setSmartRunning(false);setSmartEvent(null);setCountBeat(null);
    if(!playingRef.current)alignMetronome(null);
    if(smartStartedMetronome.current){smartStartedMetronome.current=false;if(!playingRef.current)stopMetro()}
  }
  /** Auto drone follows score time without starting Listen or scheduling flute notes. */
  function scheduleAutoDrone(fromIndex:number,withCountIn:boolean){
    clearAutoDroneSchedule();
    smartLastBpm.current=bpm;
    const c=audio(),seq=sequenceRef.current,fromMeasure=measureForEvent(fromIndex,seq.measureStarts);
    const meter=scoreFactsRef.current?.measures[fromMeasure-1]??{beats:4,beatType:4};
    const {beatLen,fullBar}=meterBeat(meter,seq.unitsPerBeat);
    const sectionBeat=config.pulsePerMeasure?fullBar/seq.unitsPerBeat:tempoSectionAt(fromMeasure)?.beat??beatLen/seq.unitsPerBeat;
    const unit=60000/(bpm*sectionBeat)/seq.unitsPerBeat;
    // A quarter second of lead: the metronome books its clicks a render later, and with only 80ms the first
    // count-in click was already in the past and got dropped (three clicks, then the music's strong downbeat).
    const clockStart=c.currentTime+.25;
    const countGrid=unmetered?{time:clockStart,beatSeconds:60/bpm,beatInBar:0,beatsPerBar:config.smartDroneCountInBeats??4}:playbackGrid(fromIndex,clockStart,unit);
    const plan=droneCountIn(clockStart,countGrid.beatSeconds,countGrid.beatsPerBar,withCountIn,unmetered?config.smartDroneCountInBeats??4:undefined);
    const start=plan.start;
    if(withCountIn){setCountLength(plan.beats);setCountBar(countGrid.beatsPerBar);for(let beat=0;beat<plan.beats;beat++)smartTimers.current.push(window.setTimeout(()=>setCountBeat(beat),Math.max(0,(clockStart+beat*countGrid.beatSeconds-c.currentTime)*1000)));smartTimers.current.push(window.setTimeout(()=>setCountBeat(null),Math.max(0,(start-c.currentTime)*1000)))}
    const pitches=droneEvents(droneChangesOf(authoredDrone,seq),seq.events,seq.measureStarts),onsets:number[]=[];
    let elapsed=0;
    for(let i=fromIndex;i<seq.events.length;i++){
      const event=seq.events[i],at=start+elapsed*unit/1000,end=at+event.d*unit/1000;
      smartCursorBeats.current.push({index:i,at,end});onsets.push(elapsed);
      smartTimers.current.push(window.setTimeout(()=>setSmartEvent(i),Math.max(0,(at-c.currentTime)*1000)));
      elapsed+=event.d;
    }
    for(let i=fromIndex;i<seq.events.length;){
      const pitch=pitches[i];let end=i+1,duration=seq.events[i].d;
      while(end<seq.events.length&&pitches[end]===pitch)duration+=seq.events[end++].d;
      const match=pitch?.match(/^([A-G][♯♭]?)(\d)$/);
      if(match&&duration>0){
        const at=start+onsets[i-fromIndex]*unit/1000,until=at+duration*unit/1000,frequency=pitchFrequency(match[1],Number(match[2]));
        // The manual drone's voice: one triangle wave, no octave layer. Set louder than the manual one, which is too quiet to hear on a tablet.
        // Same voice as the manual drone (sampledDrone.ts); the triangle branch is a fallback that no longer runs.
        const samples=droneSamplesIfReady(c);
        if(samples){const {source,gain}=droneVoice(c,samples,frequency,at,.32,Math.min(.04,until-at));gain.gain.setTargetAtTime(.0001,until,.015);source.stop(until+.08);smartNodes.current.push(source)}
        else{const osc=c.createOscillator(),gain=c.createGain();osc.type="triangle";osc.frequency.value=frequency;
        gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(.1,Math.min(at+.04,until));gain.gain.setTargetAtTime(.0001,until,.015);
        osc.connect(gain).connect(c.destination);osc.start(at);osc.stop(until+.08);smartNodes.current.push(osc)}
      }
      i=end;
    }
    if(!playing){applySectionMeter(fromMeasure);alignMetronome(withCountIn?{...countGrid,time:clockStart}:playbackGrid(fromIndex,start,unit))}
    smartTimers.current.push(window.setTimeout(stopAutoDrone,Math.max(0,(start+elapsed*unit/1000-c.currentTime)*1000)));
  }
  // Articulation only ever changes how long a note's own envelope rings,
  // never the start-to-start spacing between notes (that stays `event.d*unit`
  // regardless) — staccato fades out early to leave an audible gap, tenuto
  // and slur ring through to the next onset, and a plain tongue note keeps
  // the app's original .88 factor so pieces with no articulation data
  // (Mystery of Love) play back exactly as before.
  function articulationAudio(articulation:ArticulationMode|undefined){
    if(articulation==="staccato")return {factor:.5,peakGain:.075};
    if(articulation==="slur")return {factor:1,peakGain:.075};
    if(articulation==="tenuto")return {factor:1,peakGain:.075};
    return {factor:.88,peakGain:.075};
  }
  // Extracted from togglePlayback so a mid-playback bpm change (see the
  // [bpm] effect above) can reschedule only the notes that haven't sounded
  // yet, instead of the whole piece. Each note's delay is still an
  // independent offset from one `audioStart` fixed at call time — never
  // chained off a previous callback's actual fire time — which is what
  // keeps this drift-free regardless of setTimeout jitter.
  /**
   * Which tempo section the transport's number belongs to (the measure its
   * <sound tempo> starts on). The score's own changes (Arnold's Fantasy: 69,
   * then 180 at B) scale that number by their ratio, so a player who slowed
   * the opening down to 50 hears B slowed down by the same proportion.
   */
  const tempoSectionRef=useRef(1);
  const liveTempoPoints=useRef<TempoPoint[]>([]);
  const [liveTempo,setLiveTempo]=useState<number|null>(null);
  useEffect(()=>{
    if(!playing)return;
    let frame=0,last:number|null=null;
    const draw=()=>{
      const next=scheduledTempoAt(liveTempoPoints.current,getAudio().currentTime);
      if(next!==last){last=next;setLiveTempo(next)}
      frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    return()=>cancelAnimationFrame(frame);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- uses the current scheduled timeline ref
  },[playing]);
  /** The notes playback has scheduled, on the audio clock, for the moving cursor. */
  const cursorBeats=useRef<CursorBeat[]>([]);
  useEffect(()=>{
    const root=scoreRef.current,paper=root?.closest<HTMLElement>(".score-paper"),scroller=scoreScrollRef.current;
    if((!playing&&!smartRunning)||loading||!root||!paper||!scroller)return;
    if(getComputedStyle(paper).position==="static")paper.style.position="relative";
    const line=document.createElement("div");line.className="playback-cursor";paper.appendChild(line);
    const stops=measureStops(root.querySelectorAll<SVGGElement>(".vf-stavenote"),paper,magnifyRef.current);
    const source=playing?cursorBeats:smartCursorBeats;
    // Engraved lines in the cursor's own units, top to bottom, so following can keep the next one in view.
    const systems:FollowSystem[]=[];
    for(const stop of stops){if(!stop)continue;const system=systems.find(s=>Math.abs(s.top-stop.top)<4);if(system)system.bottom=Math.max(system.bottom,stop.bottom);else systems.push({top:stop.top,bottom:stop.bottom})}
    systems.sort((a,b)=>a.top-b.top);
    follow.remeasure();
    let frame=0,beats=source.current,pointer={k:0};
    const draw=()=>{
      if(source.current!==beats){beats=source.current;pointer={k:0}}
      const at=cursorAt(audio().currentTime,beats,stops,pointer);
      if(!at)line.style.opacity="0";
      else{
        line.style.opacity="1";
        line.style.transform=`translate(${at.x}px,${at.top}px)`;line.style.height=`${at.height}px`;
        // Following acts only when the cursor reaches a new line.
        follow.update(line,at.top,at.height,systems);
      }
      frame=requestAnimationFrame(draw);
    };
    frame=requestAnimationFrame(draw);
    return()=>{cancelAnimationFrame(frame);line.remove()};
  // Re-measure after engraving or zoom changes; the audio timeline stays intact.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- scheduled audio and zoom read refs
  },[playing,smartRunning,loading,layoutVersion,magnify]);
  // Following you: the bar the app thinks you're on gets the selection's soft purple, so a lag reads at a
  // glance. Listen playback doesn't tint (the cursor line is enough there; the user found the tint noisy).
  const nowPlayingEvent=smartRunning&&!playing?smartEvent:null;
  const nowPlayingBar=nowPlayingEvent===null?null:measureForEvent(nowPlayingEvent,sequenceRef.current.measureStarts);
  useEffect(()=>{
    const root=scoreRef.current;if(!root)return;
    root.querySelectorAll(".now-playing-bar").forEach(node=>node.remove());
    if(nowPlayingBar!==null&&!loading)tintBars(root,nowPlayingBar,nowPlayingBar,"now-playing-bar");
  },[nowPlayingBar,loading,layoutVersion]);
  // The playhead is a ref (playback reads and writes it all the time), so a tap that only moves it bumps this to
  // redraw the parked line (Dec 4: single taps stopped selecting, and the line used to stay where it was).
  const [playheadMoved,setPlayheadMoved]=useState(0);
  // Stopped with no bar selected: the playhead as a parked line, so you can see where Play will start.
  useEffect(()=>{
    const root=scoreRef.current,paper=root?.closest<HTMLElement>(".score-paper"),at=playheadRef.current;
    if(playing||smartRunning||loading||selectedMeasure!==null||at===null||!root||!paper)return;
    const note=root.querySelectorAll<SVGGElement>(".vf-stavenote")[at];if(!note)return;
    const stop=measureStops([note],paper,magnifyRef.current)[0];if(!stop)return;
    if(getComputedStyle(paper).position==="static")paper.style.position="relative";
    const line=document.createElement("div");line.className="playback-cursor playback-cursor--parked";
    line.style.transform=`translate(${stop.x}px,${stop.top}px)`;line.style.height=`${stop.bottom-stop.top}px`;
    paper.appendChild(line);
    return()=>line.remove();
  },[playing,smartRunning,loading,selectedMeasure,layoutVersion,magnify,playheadMoved]);
  /** Set when playback itself moves the number, so the [bpm] effect does not reschedule twice. */
  const skipTempoReschedule=useRef(false);
  /** The note a section change resumes from (the new section's first), for the [bpm] effect. */
  const resumeSectionAt=useRef<number|null>(null);
  function tempoSectionAt(measure:number){
    let section:TempoSection|null=null;
    for(const change of scoreFactsRef.current?.tempos??[])if(change.measure<=measure)section=change;
    return section;
  }
  /** The word a section's speed came from when the score prints no number there (TEMPO-RULE.md): the number is our suggestion, the word its label. */
  const tempoWord=tempoSectionAt(tempoSectionRef.current)?.word??null;
  /**
   * The beat the click follows in a bar: the meter's beat, unless the printed tempo counts a longer note that
   * divides the bar evenly (2/4 marked half = 60 clicks in halves, like the steady click, not in quarters).
   */
  function clickBeat(measure:number){
    const unitsPerBeat=sequenceRef.current.unitsPerBeat,{beatLen,fullBar}=meterBeat(scoreFactsRef.current?.measures[measure-1]??{beats:4,beatType:4},unitsPerBeat);
    if(config.pulsePerMeasure)return {beatLen:fullBar,fullBar};
    const printed=(tempoSectionAt(measure)?.beat??0)*unitsPerBeat,ratio=fullBar/printed;
    return printed>beatLen+1e-9&&Math.abs(ratio-Math.round(ratio))<1e-6?{beatLen:printed,fullBar}:{beatLen,fullBar};
  }
  /** The number printed on the page for a section (quarters over its mark's beat: 180/1.5 = 120). */
  const printed=(section:{quarter:number;beat:number})=>section.quarter/section.beat;
  /** The transport's number counts the page's beat, so the free metronome accents that many per bar. */
  function applySectionMeter(measure:number){
    const facts=scoreFactsRef.current?.measures[measure-1];
    if(!facts)return;
    const {beatLen,fullBar}=clickBeat(measure);
    setBeats(Math.max(1,Math.round(fullBar/beatLen)));
  }
  /** jump: tapping another bar while already playing, so the number on screen belongs to the section left behind. */
  function scheduleNotes(fromIndex:number,fresh=true,jump=false){
    setLiveTempo(null);
    const c=audio(),seq=sequenceRef.current,tempos=scoreFactsRef.current?.tempos??[];
    const fromMeasure=measureForEvent(fromIndex,seq.measureStarts);
    // The number you see when you press play is the tempo for where you start: select a passage, type 40, and
    // it plays at 40, whatever section the number was last set in (it used to be converted, so 40 set under
    // the opening's 63 started a 56 section at 36). Later sections scale from there, keeping the score's proportions.
    // A jump while already playing (tapping another bar) still converts: the number on screen then belongs to
    // the section you were in, so a jump from a 56 section to a 63 one speeds up by the same share.
    let playBpm=bpm;
    if(fresh){
      const here=tempoSectionAt(fromMeasure),was=tempoSectionAt(tempoSectionRef.current);
      if(here&&was&&here!==was&&jump){playBpm=Math.max(TEMPO_MIN,Math.min(TEMPO_MAX,Math.round(bpm*printed(here)/printed(was))));skipTempoReschedule.current=true;setPlaybackBpm(playBpm,printed(here))}
      else if(here)setPlaybackBpm(bpm,printed(here));
      // The number you pressed play with, to come back to when playback stops (sections change it as they pass).
      if(here&&!startTempo.current)startTempo.current={bpm,reference:printed(here)};
      if(here){tempoSectionRef.current=here.measure;applySectionMeter(here.measure)}
    }
    // The number counts the section's printed beat; notes are timed in quarters.
    const openingMeter=scoreFactsRef.current?.measures[fromMeasure-1]??{beats:4,beatType:4};
    const openingGrid=meterBeat(openingMeter,seq.unitsPerBeat);
    const sectionBeat=config.pulsePerMeasure?openingGrid.fullBar/seq.unitsPerBeat:tempoSectionAt(fromMeasure)?.beat??openingGrid.beatLen/seq.unitsPerBeat;
    const unit=60000/(playBpm*sectionBeat)/seq.unitsPerBeat;
    // The next change after where this starts, and the note it lands on.
    const nextChange=tempos.find(change=>change.measure>fromMeasure),changeIndex=nextChange?seq.measureStarts[nextChange.measure-1]:undefined;
    let changeAt:number|null=null;
    const beats:CursorBeat[]=[],graces:{pitch:string;level:number}[]=[];
    // A quarter second of lead: the metronome books its clicks a render later, and with only 80ms the first
    // count-in click was already in the past and got dropped (three clicks, then the music's strong downbeat).
    const clockStart=c.currentTime+.25;
    const plainGrid=unmetered&&smartMode.current?{...playbackGrid(fromIndex,clockStart,unit),time:clockStart,beatSeconds:60/playBpm,beatsPerBar:config.smartDroneCountInBeats??4,beatInBar:0}:playbackGrid(fromIndex,clockStart,unit);
    // A count-in while lined up counts at the recording's speed where you start.
    const countGrid=plainGrid;
    const countPlan=droneCountIn(clockStart,countGrid.beatSeconds,countGrid.beatsPerBar,countInPending.current,unmetered?config.smartDroneCountInBeats??4:countGrid.pickupBeats>0?countGrid.beatsPerBar+countGrid.pickupBeats:undefined);
    const countBeats=countPlan.beats,countIn=countPlan.duration;countInPending.current=false;
    const rp=rangePlay.current,audioStart=countPlan.start,slice=seq.events.slice(fromIndex,rp?.end);
    if(countIn&&!smartMode.current){setCountLength(countBeats);setCountBar(countGrid.beatsPerBar);for(let beat=0;beat<countBeats;beat++){const at=audioStart-countIn+beat*countGrid.beatSeconds;/* Booked here, now, with the metronome's own click: left to the metronome it arrived a render late and lost the first (accented) click. */playbackNodes.current.push(bookClick(c,at,beat%countGrid.beatsPerBar===0));for(const tick of countInTicks(countGrid))playbackNodes.current.push(bookTick(c,at+tick));playbackTimers.current.push(window.setTimeout(()=>setCountBeat(beat),Math.max(0,(at-c.currentTime)*1000)))}playbackTimers.current.push(window.setTimeout(()=>setCountBeat(null),Math.max(0,(audioStart-c.currentTime)*1000)))}
    if(smartMode.current){
      const pitches=droneEvents(droneChangesOf(authoredDrone,seq),seq.events,seq.measureStarts);
      if(countIn){
        setCountLength(countBeats);setCountBar(countGrid.beatsPerBar);
        for(let beat=0;beat<countBeats;beat++)playbackTimers.current.push(window.setTimeout(()=>setCountBeat(beat),80+beat*countGrid.beatSeconds*1000));
        playbackTimers.current.push(window.setTimeout(()=>setCountBeat(null),80+countIn*1000));
      }
      let elapsed=0;
      for(let i=fromIndex;i<seq.events.length;){
        const pitch=pitches[i];let end=i+1,duration=seq.events[i].d;
        while(end<seq.events.length&&pitches[end]===pitch)duration+=seq.events[end++].d;
        const match=pitch?.match(/^([A-G][♯♭]?)(\d)$/);
        if(match&&duration>0){
          const osc=c.createOscillator(),gain=c.createGain(),at=audioStart+elapsed*unit/1000,until=at+duration*unit/1000;
          osc.type='triangle';osc.frequency.value=pitchFrequency(match[1],+match[2]);
          gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(.1,Math.min(at+.04,until));gain.gain.setTargetAtTime(.0001,until,.015);
          osc.connect(gain).connect(c.destination);osc.start(at);osc.stop(until+.08);playbackNodes.current.push(osc);
        }
        elapsed+=duration;i=end;
      }
    }
    let cursor=0;
    // accel. and rit.: how fast playback runs at a point in the score, as a
    // factor of the section's speed (scoreTheory readRamps decides where each
    // one runs and toward what). A point is measure + fraction of that bar.
    const ramps=scoreFactsRef.current?.ramps??[];
    const barUnits=new Map<number,number>();
    const barLength=(measure:number)=>{
      let length=barUnits.get(measure);if(length!==undefined)return length;
      length=0;for(let k=seq.measureStarts[measure-1]??0;k<(seq.measureStarts[measure]??seq.events.length);k++)length+=seq.events[k].d;
      barUnits.set(measure,length);return length;
    };
    const speedAt=(point:number)=>{
      for(const ramp of ramps){
        const base=tempoSectionAt(ramp.measure);if(!base)continue;
        const from=ramp.measure+ramp.at,to=ramp.until,end=ramp.target?ramp.target/base.quarter:ramp.kind==="accel"?1.25:.75;
        if(point>=from&&point<to)return 1+(end-1)*(point-from)/Math.max(.01,to-from);
        // A rit. with nowhere to go holds its slower speed until "a tempo" (or a new section).
        if(point>=to&&ramp.target===null&&(ramp.release===null||point<ramp.release)&&tempoSectionAt(Math.floor(point))===base)return end;
      }
      return 1;
    };
    let atMeasure=fromMeasure,intoBar=0;
    for(let k=seq.measureStarts[fromMeasure-1]??fromIndex;k<fromIndex;k++)intoBar+=seq.events[k].d;
    /** Each note's place in units from fromIndex, its start (ms) and speed, for the metronome's beats. */
    const timeline:{units:number;ms:number;speed:number}[]=[];let unitsSoFar=0;
    // A tie is two written notes, not one — the second is still its own
    // event here (still gets its own beat position and highlight), but it
    // isn't a fresh sound, it's the first note continuing. Summing each
    // tie chain's total length once, backwards, means the chain's first
    // note gets fluteTone'd for the whole combined duration and every
    // note after it in the chain is skipped rather than re-attacking.
    const soundUnits:number[]=new Array(slice.length);for(let i=slice.length-1;i>=0;i--)soundUnits[i]=slice[i].d+(i+1<slice.length&&slice[i+1].tied?soundUnits[i+1]:0);
    slice.forEach((event,offset)=>{
      const index=fromIndex+offset,start=cursor;
      if(index===changeIndex)changeAt=start;
      while(atMeasure<seq.measureStarts.length&&index>=(seq.measureStarts[atMeasure]??Infinity)){atMeasure++;intoBar=0}
      // Lined up: this note lasts as long as the map says, written as a speed so everything downstream stays as is.
      const speed=speedAt(atMeasure+intoBar/Math.max(1,barLength(atMeasure)));
      intoBar+=event.d;
      timeline.push({units:unitsSoFar,ms:start,speed});unitsSoFar+=event.d;
      // Grace notes take no time of their own. They are collected here and
      // played quickly just before the note they decorate (below), so that
      // note still lands on its beat.
      if(event.d<=0){if(event.p)graces.push({pitch:event.p,level:event.level??1});return}
      const decorations=graces.splice(0);
      if(decorations.length&&!smartMode.current&&playbackAccompaniment.current!=="piano"){
        // About 70ms each, less when the main note is short, never before playback began.
        const each=Math.min(.07,event.d*unit/1000/3),first=Math.max(audioStart,audioStart+start/1000-decorations.length*each);
        playbackTimers.current.push(window.setTimeout(()=>{
          decorations.forEach((grace,i)=>pianoTone(grace.pitch,first+i*each,each*.95,Math.min(.2,.075*grace.level*.85)));
        },Math.max(0,start+countIn*1000-decorations.length*each*1000-300)));
      }
      // The moving cursor shows where playback is (see playbackCursor.ts);
      // notes are no longer coloured one by one.
      beats.push({index,at:audioStart+start/1000,end:audioStart+(start+event.d*unit/speed)/1000});
      playbackTimers.current.push(window.setTimeout(()=>{setPlayingEvent(index)},start+80+countIn*1000));
      // The first note always sounds: starting on the second half of a tie
      // (bar 102 of the Pavane) has no earlier note ringing to continue.
      if(!smartMode.current&&playbackAccompaniment.current!=="piano"&&event.p&&(!event.tied||offset===0)){
        const pitch=event.p,{factor,peakGain}=articulationAudio(event.articulation),absoluteStart=audioStart+start/1000,soundDuration=Math.max(.09,soundUnits[offset]*unit/speed/1000*factor);
        // Dynamics and hairpins scale the note (deriveScoreEvents works out the
        // level, 1 = mf); an accent (sf, fz…) pushes just this one note.
        // Preserve the score's decibel spacing. A square root compressed the
        // ppp-to-fff range by half, and the old cap flattened f through fff.
        const gain=Math.min(.19,.06*(peakGain/.075)*(event.level??1)*(event.accent?1.3:1)),trill=event.trill;
        playbackTimers.current.push(window.setTimeout(()=>{
          if(!trill){
            const envelope:DynamicPoint[]=[];let elapsed=0;
            for(let i=offset;i<slice.length&&(i===offset||slice[i].tied);i++){
              for(const point of slice[i].dynamics??[])envelope.push({at:(elapsed+point.at)*unit/speed/1000,level:point.level});
              elapsed+=slice[i].d;
            }
            let tail=offset;while(tail+1<slice.length&&slice[tail+1].tied)tail++;
            const next=slice[tail+1];
            const previous=slice[offset-1];
            pianoTone(pitch,absoluteStart,soundDuration,gain,!!previous?.p&&connectsSlur(previous.articulation,event.articulation,!!event.slurContinuation),envelope,!!next?.p&&connectsSlur(slice[tail].articulation,next.articulation,!!next.slurContinuation));return
          }
          // A trill alternates main and upper note, starting on the main note
          // and ending on it, at 32nd notes of the current tempo (kept
          // between about 11 and 18 notes a second so it stays a trill).
          const step=Math.min(.09,Math.max(.055,60/playBpm/8)),count=Math.max(3,Math.floor(soundDuration/step)|1);
          for(let i=0;i<count;i++)pianoTone(i%2?trill:pitch,absoluteStart+i*step,i===count-1?Math.max(step*1.05,soundDuration-i*step):step*1.08,gain*(i%2?.92:1));
        // Booked 0.3 s before it sounds (the count-in included). Booking a whole count-in early meant that pressing
        // Listen during a click track's count-in found the first bar already booked silent, and it never played.
        },Math.max(0,start+countIn*1000-300)));
      }
      cursor+=event.d*unit/speed;
    });

    // Played to the end: the playhead goes back to the top (a selection still starts the next Play itself).
    // Timed from when the audio really starts (count-in plus the quarter-second lead): counting only the count-in fired
    // a quarter second early, so a loop restarted before its last note had finished and the end of the bar was cut off.
    playbackTimers.current.push(window.setTimeout(rp?.loop?()=>restartRangeRef.current():()=>{if(!rp)playheadRef.current=null;stopPlayback()},cursor+(rp?.loop?20:160)+(audioStart-c.currentTime)*1000));
    // Just before the first note of the next section, move the number by the
    // score's ratio; the [bpm] effect then reschedules everything from that
    // note on at the new speed, metronome included.
    if(nextChange&&changeAt!==null){
      const was=tempoSectionAt(fromMeasure);
      const at=changeAt;
      // Fired just before the new section's first note is handed to the audio
      // clock (its timer runs at `at`), after the note before it has been; the
      // reschedule then starts exactly there. Guessing the resume point from
      // the time let it restart in the old section, which scheduled the same
      // change again and multiplied the speed (69 → 120 → 209 → 220).
      playbackTimers.current.push(window.setTimeout(()=>{
        if(!was)return;
        tempoSectionRef.current=nextChange.measure;applySectionMeter(nextChange.measure);
        resumeSectionAt.current=changeIndex??null;
        setPlaybackBpm(Math.max(TEMPO_MIN,Math.min(TEMPO_MAX,Math.round(playBpm*printed(nextChange)/printed(was)))),printed(nextChange));
      },Math.max(0,at+countIn*1000-8)));
    }
    if(!smartMode.current&&playbackAccompaniment.current!=='off'&&pianoSamples.current){
      const fromQuarter=seq.events.slice(0,fromIndex).reduce((sum,event)=>sum+event.d,0)/seq.unitsPerBeat;
      const msAt=(quarter:number)=>{const units=(quarter-fromQuarter)*seq.unitsPerBeat;let point=timeline[0];for(const next of timeline){if(next.units>units)break;point=next}return point?point.ms+(units-point.units)*unit/point.speed:units*unit};
      for(const note of accompanimentNotes.current){if(note.at+note.duration<=fromQuarter)continue;const start=Math.max(fromQuarter,note.at),at=msAt(start),end=msAt(note.at+note.duration);playbackNodes.current.push(sampledPianoNote(c,pianoSamples.current,transposePlan?movePitchName(note.pitch,transposePlan):note.pitch,audioStart+at/1000,Math.max(.04,(end-at)/1000),note.level))}
    }
    playbackPosition.current={audioStart,unit,from:fromIndex};
    cursorBeats.current=beats;
    if(trackDroneRef.current)bookTrackDrone();
    liveTempoPoints.current=smartMode.current?[]:timeline.map(point=>({at:audioStart+point.ms/1000,bpm:playBpm*point.speed}));
    const grid=playbackGrid(fromIndex,audioStart,unit);
    // When the beats are not one even grid (an accel. or rit., or a meter
    // change inside the section: 4/4 to 6/8 keeps the eighths the same length
    // but clicks in dotted quarters), the metronome gets every beat's time
    // from the same timeline as the notes, bar by bar in that bar's own
    // meter, with its downbeats marked for the accent. Up to the next tempo
    // mark, where playback reschedules anyway.
    let beatTimes:number[]|undefined,beatAccents:boolean[]|undefined;
    const stopUnits=Math.min(unitsSoFar,changeIndex!==undefined?timeline[changeIndex-fromIndex]?.units??Infinity:Infinity);
    const lastMeasure=measureForEvent(Math.max(fromIndex,(changeIndex??seq.events.length)-1),seq.measureStarts);
    const meterOf=(measure:number):{beats:number;beatType:number;groups?:number[]}=>scoreFactsRef.current?.measures[measure-1]??{beats:4,beatType:4};
    const startMeter=meterOf(fromMeasure);
    let meterChanges=false;
    for(let m=fromMeasure+1;m<=lastMeasure&&!meterChanges;m++){const meter=meterOf(m);meterChanges=meter.beats!==startMeter.beats||meter.beatType!==startMeter.beatType}
    // An irregular meter (5/8, 7/8, 15/16…) clicks on its uneven groups, so it always needs explicit beat times; so does
    // a subdivided click, whose ticks are laid between those beats.
    for(let m=fromMeasure;m<=lastMeasure&&!meterChanges;m++)if(meterOf(m).groups?.length)meterChanges=true;
    if(subdivisionRef.current>1)meterChanges=true;
    const subTimes:number[]=[];
    if(!smartMode.current&&!unmetered&&(meterChanges||timeline.some(point=>point.speed!==1))){
      beatTimes=[];beatAccents=[];
      let i=0;
      const timeAt=(units:number)=>{while(i<timeline.length-1&&timeline[i+1].units<=units)i++;const point=timeline[i];return audioStart+(point.ms+(units-point.units)*unit/point.speed)/1000};
      // Bar starts measured from fromIndex (so the first bar's start is at or before 0).
      let barStart=0;for(let k=seq.measureStarts[fromMeasure-1]??fromIndex;k<fromIndex;k++)barStart-=seq.events[k].d;
      for(let m=fromMeasure;m<=lastMeasure&&barStart<stopUnits;m++){
        const {beatLen,fullBar}=clickBeat(m),length=barLength(m);
        // A pickup bar is the end of a full bar: count its beats back from the barline.
        const shift=m===1&&length>0&&length<fullBar?length-fullBar:0;
        // Where this bar's clicks fall: its beat groups for an irregular meter, else every beat.
        const groups=meterOf(m).groups,written=seq.unitsPerBeat*4/meterOf(m).beatType;
        const offsets:number[]=[];
        if(groups?.length&&!shift){let at=0;for(const group of groups){if(at<length-1e-9)offsets.push(at);at+=group*written}}
        else for(let k=0;shift+k*beatLen<length-1e-9;k++)offsets.push(shift+k*beatLen);
        for(let k=0;k<offsets.length;k++){
          const at=barStart+offsets[k];
          if(at< -1e-9||offsets[k]<0)continue;
          if(at>=stopUnits)break;
          beatTimes.push(timeAt(at));beatAccents.push(k===0);
          // Subdivision ticks inside this beat: eighths (or sixteenths), halved again when the beat isn't a whole
          // number of them (a dotted-eighth beat in 15/16 ticks in sixteenths).
          if(subdivisionRef.current>1){
            const end=offsets[k+1]??length,beat=end-offsets[k];let step=subdivisionRef.current===3?beat/3:seq.unitsPerBeat/subdivisionRef.current;
            while(step>1e-9&&Math.abs(beat/step-Math.round(beat/step))>1e-6)step/=2;
            for(let t=at+step;t<barStart+end-1e-9&&t<stopUnits;t+=step)subTimes.push(timeAt(t));
          }
        }
        barStart+=length;
      }
    }
    const scheduledGrid=beatTimes&&beatAccents?{
      ...grid,
      beatTimes,beatAccents,
      ...(subTimes.length?{subTimes}:{}),
    }:grid;
    // No time signature (Scale Studio): still click on the notes' own beats, from the first note, instead of leaving the
    // metronome running on whatever phase it had when it was switched on, which drifted against Listen.
    alignMetronome(unmetered?(smartMode.current?{...countGrid,time:countIn?clockStart:audioStart}:{time:audioStart,beatSeconds:sectionBeat*seq.unitsPerBeat*unit/1000,beatInBar:0,beatsPerBar:metroBeats}):scheduledGrid);
  }
  /**
   * Where the beats fall once playback starts at `fromIndex`, for the
   * metronome to click on. Starting mid-bar (or on a pickup) the first click
   * is the next real beat, counted in that bar's meter, so beat 1 still gets
   * the accent. The returned grid describes the starting bar; scheduleNotes supplies
   * explicit beat times for later meter changes.
   */
  /**
   * Subdivision ticks inside one count-in beat, as offsets in seconds: the count-in clicks the same subdivision as
   * the metronome (eighths, triplets, sixteenths), by the same rule as playback's (a dotted beat ticks in its thirds).
   */
  function countInTicks(grid:{beatSeconds:number;beatLen?:number}){
    const sub=subdivisionRef.current,unitsPerBeat=sequenceRef.current.unitsPerBeat,beatLen=grid.beatLen??unitsPerBeat;
    if(sub<=1)return [];
    let step=sub===3?beatLen/3:unitsPerBeat/sub;
    while(step>1e-9&&Math.abs(beatLen/step-Math.round(beatLen/step))>1e-6)step/=2;
    const parts=Math.round(beatLen/step);
    return Array.from({length:Math.max(0,parts-1)},(_,k)=>(k+1)*grid.beatSeconds/parts);
  }
  function playbackGrid(fromIndex:number,audioStart:number,unit:number){
    const seq=sequenceRef.current,measure=measureForEvent(fromIndex,seq.measureStarts),barStart=seq.measureStarts[measure-1]??0;
    const {fullBar,beatLen}=clickBeat(measure);
    const units=(from:number,to:number)=>seq.events.slice(from,to).reduce((sum,event)=>sum+event.d,0);
    const firstBar=measure===1?units(0,seq.measureStarts[1]??seq.events.length):fullBar,pickup=firstBar>0&&firstBar<fullBar?fullBar-firstBar:0;
    const position=units(barStart,fromIndex)+pickup,beatsPerBar=Math.max(1,Math.round(fullBar/beatLen)),next=Math.ceil(position/beatLen-1e-9);
    // firstUnits/beatLen let scheduleNotes place beats on a bending (accel./rit.) timeline.
    return {time:audioStart+(next*beatLen-position)*unit/1000,beatSeconds:beatLen*unit/1000,beatInBar:next%beatsPerBar,beatsPerBar,firstUnits:next*beatLen-position,beatLen,pickupBeats:pickup/beatLen};
  }
  // Where Play starts, MuseScore style: the selected bars; else the playhead, which is wherever you last tapped a bar
  // or last stopped (the later of the two); else the top. The playhead is drawn as a parked purple line while
  // stopped, so you can see where Play will begin. Playing to the very end puts it back at the top.
  const playheadRef=useRef<number|null>(null);
  function startEvent(){
    const seq=sequenceRef.current,from=selectionRef.current?.from??selectedMeasure;
    if(from!==null&&from!==undefined)return seq.measureStarts[from-1]??0;
    return Math.max(0,Math.min(playheadRef.current??0,Math.max(0,seq.events.length-1)));
  }
  // Two pages chosen but the window too narrow: the engraving falls back to one page, and so must the page's
  // layout styles (they kept squeezing a single page into a thin column, as 16 nearly empty pages).
  const [spreadShown,setSpreadShown]=useState(false);
  const startTempo=useRef<{bpm:number;reference:number}|null>(null);
  // Tempo over the weeks (lib/tempoHistory.ts): once Listen or the click track has run PLAYED_ENOUGH seconds on this
  // visit (stops and bar taps add up), today's tempo is saved, counted in the opening's beat so that starting in a
  // later section still compares. Not for pages that keep their own tempos (Scale Studio counts per exercise via reps).
  const practiceRun=useRef<{seconds:number;since:number|null;best:number}>({seconds:0,since:null,best:0});
  useEffect(()=>{practiceRun.current={seconds:0,since:null,best:0}},[id]);
  useEffect(()=>{
    if(config.rememberTempo===false||config.pulsePerMeasure||unmetered)return;
    const run=practiceRun.current,opening=scoreFactsRef.current?.tempos[0],here=tempoSectionAt(tempoSectionRef.current);
    const save=()=>recordTempo({key:config.tempoHistoryKey??`piece:${id}`,title,kind:"piece"},run.best);
    if(!playing){
      if(run.since!==null){run.seconds+=(Date.now()-run.since)/1000;run.since=null}
      if(run.seconds>=PLAYED_ENOUGH)save();
      return;
    }
    run.best=Math.max(run.best,opening&&here?bpm*printed(opening)/printed(here):bpm);
    if(run.since===null)run.since=Date.now();
    const left=PLAYED_ENOUGH-run.seconds-(Date.now()-run.since)/1000;
    if(left<=0){save();return}
    const timer=window.setTimeout(save,left*1000);
    return()=>window.clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- reads the section refs as they are when playback or the number changes
  },[playing,bpm]);
  // Tapping a bar also moves the playhead there, so it is still where Play starts after the bar is let go.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- applySectionMeter is recreated every render; this follows the tapped bar only.
  useEffect(()=>{if(selectedMeasure!==null)playheadRef.current=sequenceRef.current.measureStarts[selectedMeasure-1]??null;applySectionMeter(selectedMeasure??1)},[selectedMeasure]);
  // Every reader notice (the .drone-hint pill: drone tip, notices, the recorder's mic message) sits just under the
  // toolbar, in the gap above the sheet, so it never covers the music. The toolbar's height changes with width and rows.
  useEffect(()=>{
    const bar=document.querySelector<HTMLElement>(".restored-reader .practice-bar")??document.querySelector<HTMLElement>(".practice-bar");if(!bar)return;
    const place=()=>document.documentElement.style.setProperty("--reader-notice-top",`${Math.round(bar.getBoundingClientRect().bottom)+6}px`);
    place();const observer=new ResizeObserver(place);observer.observe(bar);window.addEventListener("resize",place);
    return()=>{observer.disconnect();window.removeEventListener("resize",place);document.documentElement.style.removeProperty("--reader-notice-top")};
  },[]);
  // A new selection brings the bar tools back to their place beside it.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(()=>setRangeBarNudge({x:0,y:0}),[selectedMeasure,rangeEnd]);
  async function togglePlayback(withAccompaniment=false){
    if(!playing)playbackAccompaniment.current=withAccompaniment?accompanimentMode:"off";
    if(!playing&&playbackAccompaniment.current!=='off'){
      setPianoLoading(true);setPianoError('');try{const context=audio();await context.resume();pianoSamples.current=await loadPiano(context);if(!accompanimentNotes.current.length)throw new Error('Accompaniment is not ready');countInPending.current=true}catch(error){setPianoError(zh?'钢琴伴奏载入失败。':error instanceof Error?error.message:'Could not load piano');return}finally{setPianoLoading(false)}
    }
    smartMode.current=false;
    if(playing){if(playingEvent!==null)playheadRef.current=playingEvent;stopPlayback();return}
    setPlaying(true);
    const first=startEvent();
    setPlayingFrom(first);scheduleNotes(first);
  }
  /**
   * Play from one note rather than from the transport's start measure.
   * Re-pressing the control that started it stops, so the caller can render
   * a single play/stop button per section. The start measure moves with it,
   * so the main transport picks up where this left off.
   */
  function playFromEvent(eventIndex:number){
    smartMode.current=false;
    if(playing&&playingFrom===eventIndex){stopPlayback();return}
    if(playing)stopPlayback();
    const seq=sequenceRef.current;
    const index=Math.max(0,Math.min(eventIndex,Math.max(0,seq.events.length-1)));
    setSelectedMeasure(measureForEvent(index,seq.measureStarts));
    setPlaying(true);setPlayingFrom(index);scheduleNotes(index);
  }
  // A click anywhere off the music (page margin, heading, empty space) drops the selection, like deselecting
  // in a document. Controls keep it, since most of them act on it (Play range, Close-up, metronome, menus).
  useEffect(()=>{
    if(selectedMeasure===null||closeupOpen||playing)return;
    const away=(e:MouseEvent)=>{
      const target=e.target as Element|null;
      if(!target?.closest||scoreRef.current?.contains(target))return;
      if(target.closest("button,a,input,select,textarea,label,[role=dialog],[role=menu],[role=slider],.range-bar,.practice-bar,.reader-popover,.score-marks"))return;
      setSelectedMeasure(null);
    };
    document.addEventListener("click",away);return()=>document.removeEventListener("click",away);
  },[selectedMeasure,closeupOpen,playing]);
  /** Play the selected bars once, or round and round. Pressing the same button again stops. */
  useEffect(()=>{
    if(selectedMeasure===null)return;
    const key=(e:KeyboardEvent)=>{
      if(e.key!=="Escape"||(e.target as HTMLElement)?.closest?.("input,textarea,[role=dialog]"))return;
      if(closeupOpen)setCloseup(null);else setSelectedMeasure(null);
    };
    window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);
  },[selectedMeasure,closeupOpen]);
  /** The close-up's Rhythm mode: each new sound's start and each beat click (irregular meters in their groups), in
   *  quarter notes from the passage's first bar, plus one measure of count-in in the first bar's beats. */
  function passageRhythm(from:number,to:number):PassageRhythm{
    const seq=sequenceRef.current,upq=seq.unitsPerBeat,measures=scoreFactsRef.current?.measures;
    const clicks:PassageRhythm["clicks"]=[];let countIn:PassageRhythm["countIn"]=[];let at=0;
    for(let measure=from;measure<=to;measure++){
      const start=seq.measureStarts[measure-1]??0,end=seq.measureStarts[measure]??seq.events.length,slice=seq.events.slice(start,end);
      const meter=measures?.[measure-1]??{beats:4,beatType:4};
      const plan=measureBeatOffsets(slice.map(event=>event.d),meter,upq,measure===1);
      const units=slice.reduce((sum,event)=>sum+Math.max(0,event.d),0);
      plan.offsets.forEach((offset,k)=>clicks.push({at:at+offset/upq,accent:k===0&&!plan.pickup}));
      if(measure===from){
        // One measure of count-in. In x/8 and x/16 every written note gets a click (everyone groups 7/8 their own
        // way, so the small notes are what to count); the beat or group starts are marked, the downbeat accented.
        const full=plan.barLength/upq,unit=meter.beatType>=8?4/meter.beatType:null,groupStarts=new Set(measureBeatOffsets([plan.barLength],meter,upq).offsets.map(offset=>Math.round(offset/upq*1000)));
        const step=unit??(plan.beatLength/upq);
        countIn=Array.from({length:Math.round(full/step)},(_,k)=>({at:k*step-full,accent:k===0,group:groupStarts.has(Math.round(k*step*1000))}));
      }
      at+=units/upq;
    }
    return {clicks,countIn,length:at};
  }
  function openCloseup(){
    const current=selectionRef.current;if(!current||current.to<current.from)return;
    const printed=(position:number)=>scoreFactsRef.current?.measures[position-1]?.number??String(position);
    stopPlayback();if(smartRunning)stopAutoDrone();setFingerTip(null);setDroneArmed(false);
    setCloseup({from:current.from,to:current.to,numbers:{from:printed(current.from),to:printed(current.to)}});
  }
  /** Saves the selected bars to Tricky bits (the first tempo is the one on the metronome now), or takes them off again. */
  function toggleTrickyBit(){
    const current=selectionRef.current;if(!current||current.to<current.from)return;
    const id=bitId(config.id,current.from,current.to);
    const say=(text:string)=>{setNotice(text);window.clearTimeout(noticeTimer.current);noticeTimer.current=window.setTimeout(()=>setNotice(""),2500)};
    const printed=(position:number)=>scoreFactsRef.current?.measures[position-1]?.number??String(position);
    if(config.changeBit){
      moveBit(config.changeBit,{from:current.from,to:current.to,label:`${printed(current.from)}–${printed(current.to)}`});
      router.push(`/flute-studio/tricky-bits?open=${encodeURIComponent(id)}`);return;
    }
    if(trickyBits.some(bit=>bit.id===id)){removeBit(id);say(zh?"已从精练小节移除":"Removed from Tricky bits");return}
    addBit({pieceId:config.id,from:current.from,to:current.to,label:`${printed(current.from)}–${printed(current.to)}`,tempo:bpm});
    say(zh?"已存入精练小节":"Saved to Tricky bits");
  }
  // Opening a piece from a saved Tricky bit: select those bars and bring them into view, once the engraving is up.
  useEffect(()=>{
    if(!config.initialBars||initialBarsApplied.current||loading||!layoutVersion)return;
    initialBarsApplied.current=true;
    const {from,to}=config.initialBars;
    requestAnimationFrame(()=>{
      setRange(from,to);
      requestAnimationFrame(()=>{
        scoreRef.current?.querySelector(".play-start-bar")?.scrollIntoView({block:"center",behavior:"smooth"});
        // From the passages list: the close-up opens on those bars, ready to practise (the same as tapping its button).
        if(config.initialCloseup&&config.practiceGuide){
          const printed=(position:number)=>scoreFactsRef.current?.measures[position-1]?.number??String(position);
          setCloseup({from,to,numbers:{from:printed(from),to:printed(to)}});
        }
      });
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- initialCloseup and practiceGuide are fixed per piece, like initialBars; the close-up opens once the layout exists.
  },[loading,layoutVersion,config.initialBars]);
  function playRange(loop:boolean){
    const current=selectionRef.current;if(!current||current.to<current.from)return;
    if(playing&&rangeMode===(loop?"loop":"once")){stopPlayback();return}
    if(playing)stopPlayback();
    if(smartRunning)stopAutoDrone();
    smartMode.current=false;playbackAccompaniment.current="off";
    const seq=sequenceRef.current,start=seq.measureStarts[current.from-1]??0,end=seq.measureStarts[current.to]??seq.events.length;
    rangePlay.current={start,end,loop};setRangeMode(loop?"loop":"once");
    setFingerTip(null);setPlaying(true);setPlayingFrom(start);scheduleNotes(start);
  }
  /** The selection's tempo pill metronome: loop just these bars as a click track (count-in once, melody silent). Again stops. */
  function loopRangeClicks(bars?:{from:number;to:number}){
    const current=bars??selectionRef.current;if(!current||current.to<current.from)return;
    // Steady click (the Metronome ▾ setting): a plain click in these bars' meter, no cursor, no loop. Follows the
    // music: the silent click-track loop below, with its cursor and a count-in on every pass.
    if(steadyClick){if(playing)stopPlayback();if(!metro)applySectionMeter(current.from);toggleMetro();return}
    if(playing&&rangeMode==="click"){stopPlayback();return}
    if(playing)stopPlayback(clickTrackRef.current);
    if(smartRunning)stopAutoDrone();
    smartMode.current=false;playbackAccompaniment.current="off";
    const seq=sequenceRef.current,start=seq.measureStarts[current.from-1]??0,end=seq.measureStarts[current.to]??seq.events.length;
    rangePlay.current={start,end,loop:true};setRangeMode("click");
    clickTrackRef.current=true;setClickTrack(true);countInPending.current=true;if(!metro)toggleMetro();
    setFingerTip(null);setPlaying(true);setPlayingFrom(start);scheduleNotes(start);
  }
  /**
   * Tempo ladder (TempoLadder.tsx): a passage's way from a start tempo to a target, in steps. Nothing runs by itself:
   * you play (Listen, the selection's loop, the metronome all use this tempo), the tally counts reps, and you step up
   * or back when you choose. The tempo is the reader's own number. Reps (lib/repLog) and each step up go
   * into tempo history, under the tricky bit when these bars are one, else the passage.
   */
  type Ladder=LadderOptions&{from:number;to:number;key:string;title:string};
  const [ladder,setLadder]=useState<Ladder|null>(null);
  const [ladderSetupOpen,setLadderSetupOpen]=useState(false);
  const [ladderAt,setLadderAt]=useState<{x:number;y:number;below:boolean}|null>(null);
  const LADDER_HEIGHT=104;
  function startLadder(options:LadderOptions){
    const current=selectionRef.current;if(!current||current.to<current.from)return;
    const bit=trickyBits.find(entry=>entry.id===bitId(config.id,current.from,current.to));
    const printedBar=(position:number)=>scoreFactsRef.current?.measures[position-1]?.number??String(position);
    const bars=current.from===current.to?printedBar(current.from):zh?`${printedBar(current.from)} 至 ${printedBar(current.to)}`:`${printedBar(current.from)} to ${printedBar(current.to)}`;
    setLadderSetupOpen(false);
    setBpm(options.start);
    setLadder({...options,from:current.from,to:current.to,
      key:bit?`tricky:${bit.id}`:`passage:${config.id}:${current.from}-${current.to}`,title:zh?`${title} 第 ${bars} 小节`:`${title}, ${current.from===current.to?"bar":"bars"} ${bars}`});
  }
  /** A new tempo on the ladder. Moving up means the step below was played: it goes into tempo history. A running loop keeps going at the new tempo. */
  function ladderTempo(tempo:number){
    if(!ladder)return;
    if(tempo>bpm)recordTempo({key:ladder.key,title:ladder.title,kind:ladder.key.startsWith("tricky:")?"tricky-bit":"piece"},bpm);
    setBpm(tempo);
  }
  function closeLadder(){setLadder(null)}
  // Pinned above the passage's first bar, in the marks layer (the practice pins' frame), measured after every engrave.
  useLayoutEffect(()=>{
    const root=scoreRef.current;
    if(!ladder||!root||!marksLayer){setLadderAt(null);return}
    const measures=[...root.querySelectorAll<SVGGElement>(".vf-measure")],frame=root.getBoundingClientRect();
    const bar=measures.find(measure=>Number(measure.querySelector<SVGGElement>(".vf-stavenote[data-measure]")?.dataset.measure)===ladder.from);
    if(!bar){setLadderAt(null);return}
    // Above the bars, or under them on the first line (above it the card would cover the title) or near the top.
    const box=bar.getBoundingClientRect(),firstLine=Math.abs(box.top-(measures[0]?.getBoundingClientRect().top??box.top))<8;
    const above=box.top-frame.top-4,below=firstLine||above<LADDER_HEIGHT;
    setLadderAt({x:Math.max(4,Math.min(box.left-frame.left,frame.width-304)),y:below?box.bottom-frame.top+8:above,below});
  },[ladder,layoutVersion,marksLayer]);
  function restartRange(){
    const range=rangePlay.current;if(!range)return;
    // A click-track loop stays a click track (metronome on, melody silent) on every pass.
    const clicking=clickTrackRef.current;
    stopPlayback(clicking);rangePlay.current=range;setRangeMode(clicking?"click":"loop");
    // Following the music, each pass starts with a count-in again, like starting from the top.
    if(clicking)countInPending.current=true;
    setPlaying(true);setPlayingFrom(range.start);scheduleNotes(range.start,false);
  }
  const restartRangeRef=useRef(restartRange);restartRangeRef.current=restartRange;
  function showNoteInfo(node:SVGGElement,x:number,y:number){
    if(noteDisplay==="off"&&!fingering){setFingerTip(null);return}
    setFingerTip({pitch:node.dataset.pitch!,name:node.dataset.noteName??node.dataset.pitch!.replace(/\d/,""),octave:node.dataset.noteOctave??node.dataset.pitch!.match(/\d/)?.[0]??"",solfege:node.dataset.solfege??"",beat:node.dataset.beat??"",x,y});
  }
  function scoreMove(e:React.MouseEvent<HTMLDivElement>){
    if(annotating)return;
    // Beat sticks on: hovering a note names its count in a small dark tip, like the other hovers.
    const beatNode=activeRhythmMode!=="off"?(e.target as Element).closest<SVGGElement>(".vf-stavenote[data-beat]"):null,count=beatNode?.dataset.beat;
    if(beatNode&&count){const box=(beatNode.querySelector(".vf-notehead")??beatNode).getBoundingClientRect();setBeatTip(tip=>tip?.text===count&&tip.x===box.left+box.width/2?tip:{text:count,x:box.left+box.width/2,y:box.top})}else setBeatTip(null);
    const theory=(e.target as Element).closest<SVGElement>("[data-theory]");
    setTheoryTip(theoryEnabled&&theory?{title:theory.dataset.theoryTitle??"",text:theory.dataset.theory!,x:e.clientX,y:e.clientY}:null);
    // A fermata hangs off a notehead, so walking up from it lands on the
    // note and used to show a fingering beside the term explanation. The
    // mark you are pointing at wins, the way it already does on click.
    if(theoryEnabled&&theory){setFingerTip(null);return}
    // Hovering only opens the popover when it has something to add. Note
    // names and beat numbers are already printed on the page as overlays
    // when those are switched on, so repeating them under the pointer is
    // noise; a fingering diagram, and knowing which note a drone would
    // land on, are not on the page.
    if(!fingering&&!droneArmed){setFingerTip(null);return}
    const node=(e.target as Element).closest<SVGGElement>(".vf-stavenote[data-pitch]");
    if(!node){setFingerTip(null);return}showNoteInfo(node,e.clientX,e.clientY);
  }
  /**
   * How far a tap may land from a notehead and still count, in pixels.
   * A fingertip is far wider than an engraved notehead.
   */
  const TAP_SLOP=16;
  /**
   * The note a tap meant, when it did not quite land on one.
   *
   * SVG hit-testing only registers on the painted glyph, so a tap a couple
   * of pixels off a notehead has e.target === the <svg> itself and finds no
   * note at all. With a mouse you simply click again; with a finger you
   * cannot reliably hit a 6px glyph, which is why tapping a sounding note
   * to switch its drone off so often did nothing.
   *
   * Only taps get this. Hover is precise by nature, and measuring every
   * note on a pointermove would thrash layout on a page holding hundreds.
   */
  function noteNear(x:number,y:number){
    const root=scoreRef.current;
    if(!root)return null;
    // Bound the search to the measure under the finger rather than the
    // whole book — a scale page can carry 350 notes.
    const stack=document.elementsFromPoint(x,y);
    const scope=stack.find(el=>el.classList?.contains("vf-measure"))??root;
    let best:SVGGElement|null=null,bestDistance=Infinity;
    scope.querySelectorAll<SVGGElement>(".vf-stavenote[data-pitch]").forEach(note=>{
      const box=(note.querySelector(".vf-notehead")??note).getBoundingClientRect();
      const dx=Math.max(box.left-x,0,x-box.right),dy=Math.max(box.top-y,0,y-box.bottom);
      const distance=Math.hypot(dx,dy);
      if(distance<bestDistance){bestDistance=distance;best=note}
    });
    return bestDistance<=TAP_SLOP?best:null;
  }
  /**
   * The bar under a tap, including its empty space between notes. Hit-testing
   * is left to the browser and the comparison done in the SVG's own
   * coordinates, because score magnification makes screen rects of
   * SVG elements disagree with the pointer (see markPlayStart).
   */
  // Where the click track and the auto drone start with no bar selected: the playhead's bar (see startEvent).
  function defaultStartMeasure(){
    return playheadRef.current===null?1:measureForEvent(playheadRef.current,sequenceRef.current.measureStarts);
  }
  function measureAt(x:number,y:number){
    const root=scoreRef.current;if(!root)return null;
    // By the bar's own staff lines, not by whatever is drawn on top: a slur, beam or word ("Suddenly frantic") belongs
    // to the bar it starts in, and reaching into a short next bar (a 3/8 after a 3/4) it made taps pick the bar before.
    const byStaff=[...root.querySelectorAll<SVGGElement>(".vf-measure")].find(measure=>{
      const lines=[...measure.children].filter((child):child is SVGPathElement=>child instanceof SVGPathElement&&!child.getAttribute("class")).map(line=>line.getBoundingClientRect()).filter(box=>box.width>20&&box.height<2);
      if(!lines.length)return false;
      const left=Math.min(...lines.map(b=>b.left)),right=Math.max(...lines.map(b=>b.right)),top=Math.min(...lines.map(b=>b.top)),bottom=Math.max(...lines.map(b=>b.bottom));
      return x>=left&&x<=right&&y>=top-40&&y<=bottom+40;
    });
    const stack=document.elementsFromPoint(x,y);
    let bar=byStaff??stack.find(el=>el.classList?.contains("vf-measure")&&root.contains(el)) as SVGGElement|undefined;
    if(!bar){
      const svg=stack.find((el):el is SVGSVGElement=>el instanceof SVGSVGElement&&root.contains(el)),matrix=svg?.getScreenCTM();
      if(!svg||!matrix)return null;
      const point=new DOMPoint(x,y).matrixTransform(matrix.inverse());
      bar=[...svg.querySelectorAll<SVGGElement>(".vf-measure")].find(measure=>{const box=measure.getBBox();return point.x>=box.x&&point.x<=box.x+box.width&&point.y>=box.y-12&&point.y<=box.y+box.height+12});
    }
    const measure=Number(bar?.querySelector<SVGGElement>(".vf-stavenote[data-measure]")?.dataset.measure);
    return measure>0?measure:null;
  }
  /**
   * A term (mf, cresc., a fermata…) within a fingertip of the tap. The glyphs are small, so on a
   * tablet a tap usually lands just beside one and would otherwise select the bar underneath.
   */
  function theoryNear(x:number,y:number){
    const root=scoreRef.current;if(!root)return null;
    const slop=14;let best:SVGElement|null=null,dist=Infinity;
    root.querySelectorAll<SVGElement>("[data-theory]").forEach(el=>{
      const r=el.getBoundingClientRect();if(!r.width&&!r.height)return;
      const dx=Math.max(r.left-x,0,x-r.right),dy=Math.max(r.top-y,0,y-r.bottom),d=Math.hypot(dx,dy);
      if(d<=slop&&d<dist){best=el;dist=d}
    });
    return best as SVGElement|null;
  }
  /** Handles on both ends of a range, and the floating bar above it. Handles live inside the engraving (OSMD wipes them on a redraw, and the effect that calls this redraws them). */
  function placeRangeUi(){
    const root=scoreRef.current,scroller=scoreScrollRef.current;if(!root||!scroller)return;
    const tints=[...root.querySelectorAll<SVGElement>(".play-start-bar")];
    const handles=[...root.querySelectorAll<HTMLElement>(".range-handle")];
    if(!isRange||tints.length<1){handles.forEach(handle=>handle.remove());setRangeBarAt(null);return}
    const make=(side:"start"|"end")=>{
      const handle=document.createElement("div");handle.className="range-handle";handle.dataset.side=side;
      handle.addEventListener("pointerdown",event=>{
        event.preventDefault();event.stopPropagation();handle.setPointerCapture(event.pointerId);touchSelecting.current=true;swallowClick.current=true;
        const move=(moved:PointerEvent)=>moveHandleRef.current(side,moved.clientX,moved.clientY);
        const done=()=>{handle.removeEventListener("pointermove",move);handle.removeEventListener("pointerup",done);handle.removeEventListener("pointercancel",done);touchSelecting.current=false};
        handle.addEventListener("pointermove",move);handle.addEventListener("pointerup",done);handle.addEventListener("pointercancel",done);
      });
      root.appendChild(handle);return handle;
    };
    const start=handles.find(h=>h.dataset.side==="start")??make("start"),end=handles.find(h=>h.dataset.side==="end")??make("end");
    const box=root.getBoundingClientRect(),scale=root.offsetWidth?box.width/root.offsetWidth:1,first=tints[0].getBoundingClientRect(),last=tints[tints.length-1].getBoundingClientRect();
    start.style.left=`${(first.left-box.left)/scale}px`;start.style.top=`${(first.bottom-box.top)/scale}px`;
    end.style.left=`${(last.right-box.left)/scale}px`;end.style.top=`${(last.bottom-box.top)/scale}px`;
    updateRangeBar();
  }
  /** The floating bar sits just above the first bar, or under the last one when there is no room above. */
  function updateRangeBar(){
    const root=scoreRef.current,scroller=scoreScrollRef.current;if(!root||!scroller)return;
    const tints=[...root.querySelectorAll<SVGElement>(".play-start-bar")];
    if(!isRange||tints.length<1){setRangeBarAt(null);return}
    const last=tints[tints.length-1].getBoundingClientRect(),scrollerBox=scroller.getBoundingClientRect();
    // What you can actually see of the music: below the toolbar and inside the window, whichever box scrolls.
    const toolbar=document.querySelector(".restored-reader .practice-bar")?.getBoundingClientRect();
    const view={top:Math.max(scrollerBox.top,toolbar?.bottom??0),bottom:Math.min(scrollerBox.bottom,window.innerHeight)};
    // The selection's last line scrolled out of sight: no pill (it used to slide up under the toolbar). It comes back with the music.
    if(last.bottom<view.top||last.top>view.bottom){setRangeBarAt(null);return}
    // Above the selection's last line.
    // Below the selection only when there is no room above. Always inside the window.
    const bar=document.querySelector<HTMLElement>(".range-bar"),width=bar?.offsetWidth??176,height=bar?.offsetHeight??50;
    // From the middle of the selection's last line: reaching right, or left when the right would leave the window.
    const lineStart=Math.min(...tints.filter(tint=>Math.abs(tint.getBoundingClientRect().top-last.top)<2).map(tint=>tint.getBoundingClientRect().left));
    const middle=(lineStart+last.right)/2;
    let x=middle;if(x+width>window.innerWidth-8)x=middle-width;
    x=Math.max(8,Math.min(x,window.innerWidth-width-8));
    // Above everything drawn in the selected bars on that line (high notes, ledger lines, slurs reach well above the
    // staff tint, and the pill used to sit on them, so it had to be dragged off every time).
    const sel=selectionRef.current,inkTop=Math.min(last.top,...[...(scoreRef.current?.querySelectorAll<SVGGElement>(".vf-measure")??[])].filter(measure=>{const n=Number(measure.querySelector<SVGGElement>(".vf-stavenote[data-measure]")?.dataset.measure);return !!sel&&n>=sel.from&&n<=sel.to}).map(measure=>measure.getBoundingClientRect()).filter(box=>box.bottom>=last.top-4&&box.top<=last.bottom+4).map(box=>box.top));
    let y=inkTop-height-6;if(y<view.top+6)y=Math.min(last.bottom+30,view.bottom-height-6);
    setRangeBarAt(previous=>previous&&Math.abs(previous.x-x)<1&&Math.abs(previous.y-y)<1?previous:{x,y});
  }
  /** A handle was dragged: the bar under the finger (a little above the handle) becomes that end of the range. */
  function moveHandle(side:"start"|"end",x:number,y:number){
    const bar=measureAt(x,y-30)??measureAt(x,y),current=selectionRef.current;
    if(bar===null||!current)return;
    if(side==="start")setRange(Math.min(bar,current.to),current.to);else setRange(current.from,Math.max(bar,current.from));
  }
  useEffect(()=>{
    const scroller=scoreScrollRef.current;if(!scroller)return;
    const block=(e:TouchEvent)=>{if(touchSelecting.current&&e.cancelable)e.preventDefault()};
    // Safety net: once every finger is off the glass nothing can still be selecting, whatever pointer events were missed.
    const lifted=(e:TouchEvent)=>{if(e.touches.length===0)touchSelecting.current=false};
    const follow=()=>updateRangeBar();
    // Any scroll moves the pill with its bars, the page's as well as the score box's (capture catches both).
    scroller.addEventListener("touchmove",block,{passive:false});window.addEventListener("touchend",lifted,{passive:true});window.addEventListener("touchcancel",lifted,{passive:true});window.addEventListener("scroll",follow,{passive:true,capture:true});window.addEventListener("resize",follow);
    return()=>{scroller.removeEventListener("touchmove",block);window.removeEventListener("touchend",lifted);window.removeEventListener("touchcancel",lifted);window.removeEventListener("scroll",follow,{capture:true});window.removeEventListener("resize",follow)};
  });
  const moveHandleRef=useRef(moveHandle);moveHandleRef.current=moveHandle;
  /**
   * Selecting a range by pointer. A mouse drags once it enters a second bar (so a plain click stays a click). A finger needs a
   * long press first (about 0.4s without moving), because a plain drag has to keep scrolling; after the press, the drag extends the range.
   */
  function scorePointerDown(e:React.PointerEvent<HTMLDivElement>){
    swallowClick.current=false;
    // Pitch mode keeps selection: a drag (or a long press) picks bars, and a plain tap still goes to the note (scoreClick).
    if(annotating||(e.pointerType==="mouse"&&e.button!==0)||(e.target as Element).closest("[data-theory],.range-handle"))return;
    // A second finger while one is down (a pinch, a resting hand) is not a new selection. It used to replace the
    // gesture, so the first finger's lift was ignored, touchSelecting stayed on and the score stopped scrolling.
    const active=gesture.current;
    if(active&&active.id!==e.pointerId){window.clearTimeout(active.timer);gesture.current=null;touchSelecting.current=false;return}
    const bar=measureAt(e.clientX,e.clientY);if(bar===null)return;
    const g={id:e.pointerId,type:e.pointerType,x:e.clientX,y:e.clientY,bar,mode:"idle" as "idle"|"drag"|"press",timer:0};
    gesture.current=g;
    if(e.pointerType!=="mouse")g.timer=window.setTimeout(()=>{
      if(gesture.current!==g)return;
      g.mode="press";touchSelecting.current=true;setFingerTip(null);setRange(bar,bar);navigator.vibrate?.(8);
    },400);
  }
  function scorePointerMove(e:React.PointerEvent<HTMLDivElement>){
    const g=gesture.current;if(!g||g.id!==e.pointerId)return;
    if(g.mode==="idle"){
      if(g.type==="mouse"){
        if(e.buttons!==1)return;
        const bar=measureAt(e.clientX,e.clientY);
        if(bar!==null&&bar!==g.bar){g.mode="drag";swallowClick.current=true;setFingerTip(null);setRange(Math.min(g.bar,bar),Math.max(g.bar,bar))}
      }else if(Math.hypot(e.clientX-g.x,e.clientY-g.y)>8){window.clearTimeout(g.timer);gesture.current=null}
      return;
    }
    const bar=measureAt(e.clientX,e.clientY);
    if(bar!==null)setRange(Math.min(g.bar,bar),Math.max(g.bar,bar));
  }
  function scorePointerEnd(e:React.PointerEvent<HTMLDivElement>){
    const g=gesture.current;if(!g||g.id!==e.pointerId)return;
    window.clearTimeout(g.timer);
    if(g.mode!=="idle"){swallowClick.current=true;touchSelecting.current=false}
    gesture.current=null;
  }
  /**
   * Drag the bar tools anywhere on the pill when they cover what you are reading (no grip: a move of a few pixels is
   * a drag, a still tap is a button press). Stays moved until a different selection. The release never reaches the
   * score, which read it as a tap on empty space and cleared the selection, taking the pill with it.
   */
  const rangeBarDragged=useRef(false);
  function dragRangeBar(e:React.PointerEvent<HTMLDivElement>){
    if(e.button!==0)return;
    e.stopPropagation();
    const id=e.pointerId,startX=e.clientX,startY=e.clientY,origin={...rangeBarNudge};let moving=false;
    rangeBarDragged.current=false;
    const move=(ev:PointerEvent)=>{
      if(ev.pointerId!==id)return;
      const dx=ev.clientX-startX,dy=ev.clientY-startY;
      if(!moving&&Math.hypot(dx,dy)<5)return;
      if(!moving){moving=true;rangeBarDragged.current=true}
      ev.preventDefault();setRangeBarNudge({x:origin.x+dx,y:origin.y+dy});
    };
    const end=(ev:PointerEvent)=>{
      if(ev.pointerId!==id)return;window.removeEventListener("pointermove",move);window.removeEventListener("pointerup",end);window.removeEventListener("pointercancel",end);
      if(!moving)return;
      // The release can land as a click on the page, not the pill (the "tap away clears the selection" listener):
      // swallow that one click, first in line, so a drag never deselects.
      const swallow=(click:MouseEvent)=>{click.stopPropagation();click.preventDefault();window.removeEventListener("click",swallow,true)};
      window.addEventListener("click",swallow,true);window.setTimeout(()=>window.removeEventListener("click",swallow,true),400);
    };
    // On the window: once the pointer leaves the pill, its moves go to whatever is under it.
    window.addEventListener("pointermove",move);window.addEventListener("pointerup",end);window.addEventListener("pointercancel",end);
  }
  /** "Scales in this piece": read the piece's runs (pieceScales) and open Scale Studio set to exactly those, full range. */
  function openPieceScales(){
    const seq=sequenceRef.current,signatures=(scoreFactsRef.current?.measures??[]).map(measure=>measure.fifths);
    const found=pieceScales(seq.events,seq.measureStarts,signatures,seq.unitsPerBeat);
    if(!found.length){setNotice(zh?"这首曲子里没有找到明显的音阶或琶音。":"No clear scales or arpeggios found in this piece.");window.clearTimeout(noticeTimer.current);noticeTimer.current=window.setTimeout(()=>setNotice(""),2500);return}
    const scales=found.map(scale=>`${scale.key}:${scale.type}:${scale.form}`).join(",");
    window.location.href=`/flute-studio/exercises/scales?scales=${encodeURIComponent(scales)}&back=${encodeURIComponent(window.location.pathname)}`;
  }
  function scoreClick(e:React.MouseEvent<HTMLDivElement>){
    if(annotating)return;
    if(swallowClick.current){swallowClick.current=false;return}
    if(config.story&&(e.target as Element).closest("[data-composer-card]")){setTheoryTip(null);setStoryCard(storyCard?null:{x:e.clientX,y:e.clientY});return}
    setStoryCard(null);
    const node=(e.target as Element).closest<SVGGElement>(".vf-stavenote[data-pitch]")??noteNear(e.clientX,e.clientY);
    // Directly on a term, or near one when the tap isn't right on a note.
    const onNote=!!(e.target as Element).closest(".vf-stavenote");
    const theory=(e.target as Element).closest<SVGElement>("[data-theory]")??(theoryEnabled&&!onNote?theoryNear(e.clientX,e.clientY):null);
    if(theoryEnabled&&theory){setTheoryTip({title:theory.dataset.theoryTitle??"",text:theory.dataset.theory!,x:e.clientX,y:e.clientY});return}
    setTheoryTip(null);
    // Pitch mode: a tap on or near a note moves the cursor there (a fingertip rarely lands on the notehead itself, and
    // a miss used to select the bar instead); only a tap away from every note selects or clears bars.
    if(onPracticeNote&&node){onPracticeNote(Number(node.dataset.event));return}
    // A tap is the only gesture a tablet has, so it cannot mean "sound this
    // note" and "start playback here" at once. With the drone control on, a
    // tap right on a note drones it and a tap anywhere else in the bar still
    // picks the bar Listen starts from; otherwise a tap picks the bar (tap it
    // again to go back to the top) and tells you about the note under it.
    // With the drone on, a tap NEAR a note counts too, as in Pitch mode: a fingertip rarely lands on the notehead,
    // and a miss used to select the bar instead (Nov 17).
    const onPitch=(e.target as Element).closest<SVGGElement>(".vf-stavenote[data-pitch]")??(droneArmed&&node?.dataset.pitch?node:null);
    const match=onPitch?.dataset.pitch!.match(/^([A-G][♯♭]?)(\d)$/);
    if(droneArmed&&onPitch&&match){toggleDrone(match[1],+match[2]);showNoteInfo(onPitch,e.clientX,e.clientY);return}
    const measure=measureAt(e.clientX,e.clientY)??(node?Number(node.dataset.measure)||null:null);
    // Shift-click: everything from the first selected bar to this one.
    if(e.shiftKey&&measure!==null&&selection){const anchor=selection.from;setRange(Math.min(anchor,measure),Math.max(anchor,measure));setFingerTip(null);return}
    // Auto drone running: a tap on a bar redoes it from there, with a count-in, like the click track.
    if(smartRunning&&!playing&&measure!==null){follow.rejoin();setSelectedMeasure(measure);setSmartEvent(null);scheduleAutoDrone(sequenceRef.current.measureStarts[measure-1]??0,true);setFingerTip(null);return}
    // While Listen is playing, a tap on a bar jumps playback there.
    if(playing&&!smartMode.current&&measure!==null){
      // Following the music with the metronome: tapping a bar redoes it from there, still silent, with a count-in to come in on.
      if(clickTrackRef.current){stopPlayback(true);setSelectedMeasure(measure);follow.rejoin();countInPending.current=true;setPlaying(true);const first=sequenceRef.current.measureStarts[measure-1]??0;setPlayingFrom(first);scheduleNotes(first,true,true);setFingerTip(null);return}
      stopPlayback();setSelectedMeasure(measure);follow.rejoin();
      const first=sequenceRef.current.measureStarts[measure-1]??0;
      setPlaying(true);setPlayingFrom(first);scheduleNotes(first,true,true);
      setFingerTip(null);return;
    }
    // Selecting a bar takes a double tap (Dec 4). A single tap only moves the playhead there and lets any selection
    // go, and a tap on a note tells you about it (fingering, name); the second tap on the same bar within 350ms,
    // on a note or not, selects the bar.
    const now=performance.now(),previous=lastBarTap.current;
    const doubleTap=measure!==null&&(e.detail>=2||(!!previous&&previous.measure===measure&&now-previous.at<350));
    lastBarTap.current=doubleTap||measure===null?null:{measure,at:now};
    if(!doubleTap){
      if(measure!==null){playheadRef.current=sequenceRef.current.measureStarts[measure-1]??playheadRef.current;setPlayheadMoved(n=>n+1)}
      setSelectedMeasure(null);
      if(node)showNoteInfo(node,e.clientX,e.clientY);else setFingerTip(null);
      return;
    }
    // A double tap inside a shaded tricky bit selects the whole bit, so its tools (and Steady click's beats per bar) are for
    // those bars, not a single bar of them. Shift-click still picks any range.
    if(showTricky&&measure!==null&&!(selection&&measure>=selection.from&&measure<=selection.to)){
      const bit=pieceBits.find(b=>measure>=b.from&&measure<=b.to);
      if(bit){setRange(bit.from,bit.to);setFingerTip(null);return}
    }
    if(measure!==null&&!(selection&&measure>=selection.from&&measure<=selection.to)){
      const run=hiddenBarGroups.find((g:{from:number;to:number})=>measure>=g.from&&measure<=g.to);
      if(run){playheadRef.current=sequenceRef.current.measureStarts[run.from-1]??playheadRef.current;setRange(run.from,run.to);setFingerTip(null);return}
    }
    // The double-tapped bar becomes the single selected bar, and Play starts there.
    playheadRef.current=sequenceRef.current.measureStarts[measure!-1]??playheadRef.current;
    setSelectedMeasure(measure);setFingerTip(null);
  }
  /**
   * Re-engrave for paper, hand over to the browser's own print-to-PDF, then
   * put the screen layout back.
   *
   * The browser's window is the point rather than something to route
   * around: "Save as PDF", paper size and margins already live there, and a
   * real PDF writer in the page would mean shipping a PDF library to render
   * something the browser can already render.
   *
   * The document title is swapped for the piece's own while it happens,
   * because that is what every browser offers as the default filename — so
   * the save comes up as "Major scales.pdf" rather than the tab's title.
   */
  /**
   * Write the score out as a real PDF file.
   *
   * Engraved OFF-SCREEN, in a second OSMD instance of its own. The first
   * version re-laid-out the score you were looking at and put it back
   * afterwards, which made the viewer jump about every time you pressed
   * download. Nothing here touches the visible engraving at all.
   *
   * It is also deliberately NOT a copy of your screen settings. Notation
   * size, system spacing and note spacing are reading preferences — how
   * you like the music on a screen at whatever width the window happens to
   * be — and paper has none of those problems. So the PDF is engraved at
   * one traditional size, the same for everybody, every time. The only
   * setting it keeps is where the line breaks go, because that is a
   * decision about the music rather than about the screen, and it already
   * lives in the MusicXML.
   *
   * Vector, not a screenshot: OSMD draws noteheads and stems as paths, so
   * they convert straight through and stay sharp at any zoom.
   */
  async function downloadPdf(){
    if(exportingRef.current)return;
    exportingRef.current=true;
    setExporting(true);
    const stage=document.createElement("div");
    // Off-screen rather than display:none — OSMD has to measure what it
    // draws, and a hidden element measures zero.
    stage.style.cssText=`position:fixed;left:-10000px;top:0;width:${PRINT_PAGE_WIDTH}px;pointer-events:none;opacity:0`;
    document.body.appendChild(stage);
    try{
      const [{OpenSheetMusicDisplay},{jsPDF},{svg2pdf}]=await Promise.all([
        import("opensheetmusicdisplay"),import("jspdf"),import("svg2pdf.js"),
      ]);
      // The PDF header below owns the title and byline; avoid engraving a second copy.
      const osmd=new OpenSheetMusicDisplay(stage,{backend:"svg",autoResize:false,drawTitle:false,drawComposer:false,drawingParameters:"compacttight"});applySlurRules(osmd);
      osmd.setOptions({pageFormat:"A4 P",drawMeasureNumbers:true,drawPartNames:false,drawMetronomeMarks:true,newSystemFromXML:lineBreak?.value??false});
      osmd.EngravingRules.RenderChordSymbols=false; if(unmetered)osmd.EngravingRules.MeasureRightMargin=2;
      osmd.EngravingRules.RenderMultipleRestMeasures=true;osmd.EngravingRules.AutoGenerateMultipleRestMeasuresFromRestMeasures=false;
      const printTitle=plainAccidentals(printConfig?.title??title);
      let printFacts:ScoreFacts|null=null;
      osmd.OnXMLRead=original=>{const xml=transposeForReader(original,transposition,false);printFacts=readScoreFacts(xml);return prepareScore(xml,printTitle)};
      const suppress=unmetered?applyExerciseRules(osmd):()=>{};
      await osmd.load(printConfig?.asset??asset,printTitle);
      suppress();
      const tuck=(printFacts as ScoreFacts|null)?.tempoWordsWithMetronome??false;
      osmd.EngravingRules.MetronomeMarkYShift=tuck?METRONOME_TUCK_SHIFT:-1;
      osmd.EngravingRules.PageLeftMargin=PRINT_MARGIN;
      osmd.EngravingRules.PageRightMargin=PRINT_MARGIN;
      osmd.EngravingRules.PageTopMargin=PRINT_TOP_MARGIN;
      osmd.EngravingRules.PageTopMarginNarrow=PRINT_TOP_MARGIN;
      osmd.EngravingRules.PageBottomMargin=PRINT_MARGIN;
      osmd.EngravingRules.PageFormat.width=PAGE_MM.width;
      osmd.EngravingRules.PageFormat.height=PAGE_MM.height;
      osmd.EngravingRules.MeasureRightMargin=0.6;
      // Engraving defaults, not the reader's: 12 is standard system
      // density and 1 is unstretched note spacing.
      osmd.EngravingRules.MinimumDistanceBetweenSystems=12;
      osmd.EngravingRules.VoiceSpacingMultiplierVexflow=1;
      // Measure, then set. A staff space is the unit every other dimension
      // in engraving is quoted in, so sizing the page by measuring one and
      // scaling it to the traditional 1.75mm lands the same size on paper
      // whatever the zoom happened to be.
      osmd.zoom=1;
      osmd.render();
      const measured=staffSpaceMm(stage);
      // Clamped so a measurement that goes wrong cannot collapse or explode
      // the whole book; at the extremes it just engraves at zoom 1.
      const scale=measured?Math.min(3,Math.max(.3,STAFF_SPACE_MM/measured)):1;
      if(Math.abs(scale-1)>0.01){osmd.zoom=scale;suppress();osmd.render()}
      reshapeSlurs(stage);
      liftCollidingSlurs(stage);
      spaceMetronomeMarks(stage);
      if(tuck)tuckMetronomeMarks(stage);
      hideStackedMetronomeMarks(stage);
      alignDynamicLines(stage);
      const pages=[...stage.querySelectorAll<SVGSVGElement>(":scope > div > svg")];
      if(!pages.length)return;
      // compress: the engraving is thousands of small paths, and flate
      // takes a twelve-page book from megabytes to something you can email.
      const pdf=new jsPDF({orientation:"portrait",unit:"mm",format:"a4",compress:true});
      for(let index=0;index<pages.length;index++){
        if(index)pdf.addPage();
        plainTextAccidentals(pages[index]);
        await svg2pdf(pages[index],pdf,{x:0,y:0,width:PAGE_MM.width,height:PAGE_MM.height});
      }
      pdf.setPage(1);
      pdf.setFont("times","normal");
      pdf.setFontSize(18);
      pdf.text(printTitle,PAGE_MM.width/2,13,{align:"center"});
      pdf.setFont("times","italic");
      pdf.setFontSize(9);
      pdf.setTextColor(110);
      pdf.text(BYLINE,PAGE_MM.width/2,19,{align:"center"});
      pdf.save(`${printTitle}.pdf`);
    }catch(e){
      setError(!zh&&e instanceof Error?e.message:t.scoreViewer.engravingFailed);
    }finally{
      stage.remove();
      exportingRef.current=false;
      setExporting(false);
    }
  }

  // Built once and handed to both the settings panel and anything drawing
  // on the score, so a tempo mark on the page can drive the transport the
  // same way a row in a panel does.
  // The notes the current drone sits under turn blue, the same way notes with a manual drone do.
  useEffect(()=>{
    const root=scoreRef.current;if(!root)return;
    root.querySelectorAll('.vf-stavenote.smart-drone-active').forEach(n=>n.classList.remove('smart-drone-active'));
    if(!smartRunning||smartEvent===null)return;
    const seq=sequenceRef.current,pitches=droneEvents(droneChangesOf(authoredDrone,seq),seq.events,seq.measureStarts),audible=pitches[smartEvent];if(!audible)return;
    let first=smartEvent,last=smartEvent;
    while(first>0&&pitches[first-1]===audible)first--;
    while(last+1<pitches.length&&pitches[last+1]===audible)last++;
    // Only the notes that are the drone's own pitch, in its own octave as written on the page, not everything it sounds under.
    const tonic=droneEvents(droneChangesOf(authoredDrone,seq).map(change=>({...change,pitch:change.displayPitch??change.pitch})),seq.events,seq.measureStarts)[smartEvent];if(!tonic)return;
    const spell=(pitch:string)=>pitch.replace(/#/g,'♯').replace(/^([A-G])b/,'$1♭'),target=spell(tonic);
    root.querySelectorAll<SVGGElement>('.vf-stavenote[data-event]').forEach(node=>{
      const index=Number(node.dataset.event),written=node.dataset.noteName&&node.dataset.noteOctave?node.dataset.noteName+node.dataset.noteOctave:node.dataset.pitch;
      if(index>=first&&index<=last&&written&&spell(written)===target)node.classList.add('smart-drone-active');
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps -- authoredDrone is a new array every render; a transposition change re-engraves and bumps layoutVersion, which is listed.
  },[smartRunning,smartEvent,layoutVersion,config.smartDrone]);

  const readerControls:ReaderControls={bpm,setTempo:setBpm,metronome:metro,toggleMetronome:toggleMetro,playing,playFromEvent,playingFrom,playingEvent,download:downloadPdf,exporting};
  /** Books the auto drone on the click track's note times, from now on. Earlier bookings are dropped first. */
  function bookTrackDrone(){
    const c=audio(),now=c.currentTime;
    trackDroneNodes.current.forEach(node=>{try{node.stop()}catch{/* already ended */}});trackDroneNodes.current=[];
    const seq=sequenceRef.current,times=cursorBeats.current,pitches=droneEvents(droneChangesOf(authoredDrone,seq),seq.events,seq.measureStarts);
    for(let k=0;k<times.length;){
      const pitch=pitches[times[k].index];let end=k+1;
      while(end<times.length&&pitches[times[end].index]===pitch)end++;
      const match=pitch?.match(/^([A-G][♯♭]?)(\d)$/),at=Math.max(times[k].at,now+.02),until=times[end-1].end;
      if(match&&until>at+.05){
        const frequency=pitchFrequency(match[1],Number(match[2])),samples=droneSamplesIfReady(c);
        if(samples){const {source,gain}=droneVoice(c,samples,frequency,at,.32,Math.min(.04,until-at));gain.gain.setTargetAtTime(.0001,until,.015);source.stop(until+.08);trackDroneNodes.current.push(source)}
        else{const osc=c.createOscillator(),gain=c.createGain();osc.type="triangle";osc.frequency.value=frequency;gain.gain.setValueAtTime(.0001,at);gain.gain.linearRampToValueAtTime(.1,Math.min(at+.04,until));gain.gain.setTargetAtTime(.0001,until,.015);osc.connect(gain).connect(c.destination);osc.start(at);osc.stop(until+.08);trackDroneNodes.current.push(osc)}
      }
      k=end;
    }
  }
  function setTrackDroneOn(on:boolean){
    trackDroneRef.current=on;setTrackDrone(on);
    if(on)bookTrackDrone();else{trackDroneNodes.current.forEach(node=>{try{node.stop()}catch{/* already ended */}});trackDroneNodes.current=[]}
  }
  function toggleAutoDrone(){
    // The click track is already running: the drone just switches on or off over it, in time with the clicks.
    if(clickTrackRef.current&&playing){setTrackDroneOn(!trackDroneRef.current);return}
    if(smartRunning){stopAutoDrone();return}
    // The drone follows the music's timeline, so the metronome always comes along to keep you on it.
    stopAllDrones();setDroneArmed(false);if(!metro){toggleMetro();smartStartedMetronome.current=true}setSmartEvent(null);setSmartRunning(true);
    const first=sequenceRef.current.measureStarts[(selectedMeasure??defaultStartMeasure())-1]??0;scheduleAutoDrone(first,true);
  }
  // Tap a note or follow the music: one studio-wide setting (lib/droneMode), in Settings and, on wider screens, in
  // the drone's ▾ menu. A phone has no ▾ (Nov 17), so the toolbar fits one row; it changes it in Settings.
  const droneOn=droneMode==="auto"?smartRunning||trackDrone:droneArmed||drones.length>0;
  const droneControls=<>          <div className="transport-menu drone-group">
            <button aria-label={droneMode==="auto"?(smartRunning||trackDrone?(zh?"停止自动持续音":"Stop auto drone"):(zh?"开始自动持续音":"Start auto drone")):t.scoreViewer.drone} aria-pressed={droneOn} data-tip={droneMode==="auto"?(smartRunning||trackDrone?(zh?"停止":"Stop"):(zh?"预备拍后跟随乐谱":"Follows the music after a count-in")):droneArmed?undefined:t.scoreViewer.droneTip} className={droneOn?"tool on has-tip drone-tool":"tool has-tip drone-tool"} onMouseLeave={event=>{delete event.currentTarget.dataset.tipOff}} onClick={event=>{/* The tip explains the button; right after pressing it, it only gets in the way. */event.currentTarget.dataset.tipOff="";if(droneMode==="auto"){toggleAutoDrone();return}if(droneArmed)stopAllDrones();else flashDroneHint();setDroneArmed(!droneArmed)}}><PracticeIcon name="drone"/>{t.scoreViewer.drone}<small>{droneMode==="auto"?(zh?"自动":"Auto"):drones.length?drones.join("+"):droneArmed?t.scoreViewer.droneOn:t.scoreViewer.droneOff}</small></button>
            <ReaderPopover label={zh?"持续音选项":"Drone options"} className="drone-options" panelClassName="reader-play-card" trigger={<ChevronIcon/>}>
              {/* Tap a note to hold it, or let the drone follow the music bar by bar. Remembered per piece.
                  Laid out like the piano card: the mode switch with its own play button, so picking "Follows the
                  music" here starts it here, not by closing the menu and pressing Drone again (Nov 19). */}
              <div className="reader-play-row"><div className="view-switch panel-switch" role="group" aria-label={zh?"持续音":"Drone"}><button aria-pressed={droneMode==="tap"} onClick={()=>setDroneMode("tap")}>{zh?"点击音符":"Tap a note"}</button><button aria-pressed={droneMode==="auto"} onClick={()=>setDroneMode("auto")}>{zh?"跟随乐谱":"Follows the music"}</button></div>
                {droneMode==="auto"&&<button className={`reader-play-start${smartRunning||trackDrone?" on":""}`} aria-label={smartRunning||trackDrone?(zh?"停止自动持续音":"Stop auto drone"):(zh?"开始自动持续音":"Start auto drone")} onClick={toggleAutoDrone}><PracticeIcon name={smartRunning||trackDrone?'pause':'play'}/></button>}</div>
              {droneMode==="auto"&&<p className="reader-setting-note">{config.smartDrone?(zh?"使用这首曲子设定好的持续音。":"Uses this piece's own drone notes."):(zh?"每小节持续时间最长的音；全是休止的小节不发声。":"Each bar's longest-held note. Bars of rests stay silent.")}</p>}
            </ReaderPopover>
          </div></>;
  // One Accompaniment tool: the score's piano part (when the piece has one) and your own accompaniment file.
  // The piece's piano part. While the samples load, the play button itself shows it (a spinning ring) instead of a
  // line of text appearing under the row, which made the card jump.
  const accompanimentControl=config.accompaniment&&<ReaderPopover panelClassName="reader-play-card" label={zh?'伴奏':'Accompaniment'} trigger={<><PracticeIcon name="piano"/>{zh?'钢琴':'Piano'}</>} className={`tool has-tip reader-accompaniment${playing&&playbackAccompaniment.current!=='off'?' on':''}`}><div className="reader-play-row"><div className="view-switch panel-switch" role="group" aria-label={zh?"伴奏方式":"Accompaniment playback"}>{([['piano',zh?'仅钢琴':'Piano only'],['both',zh?'钢琴与长笛':'Piano + flute']] as const).map(([mode,label])=><button key={mode} aria-pressed={accompanimentMode===mode} onClick={()=>{if(playing)stopPlayback();setAccompanimentMode(mode)}}>{label}</button>)}</div><button className={`reader-play-start${playing?" on":""}${pianoLoading?" is-loading":""}`} disabled={pianoLoading} aria-busy={pianoLoading} aria-label={pianoLoading?(zh?'正在载入钢琴':'Loading piano'):playing?(zh?'暂停':'Pause'):(zh?'开始播放':'Start playback')} onClick={()=>togglePlayback(true)}>{pianoLoading?<span className="reader-play-spinner" aria-hidden="true"/>:<PracticeIcon name={playing?'pause':'play'}/>}</button></div>{pianoError&&<p role="alert">{pianoError}</p>}</ReaderPopover>;
  // Key: step the whole piece up or down a half step at a time, or move it an octave; one tap back to the original.
  const moved=!!(transposition.semitones||transposition.octave);
  const keyControls=config.transposable&&transposeInfo&&(()=>{
    const shown=transposedKey(transposeInfo.written,transposition),{low,high,lowName,highName}=transposeInfo;
    const step=(by:number)=>setTransposition({...transposition,semitones:transposition.semitones+by});
    const octave=(value:number)=>setTransposition({...transposition,octave:value});
    const tooLow=low!==null&&low<FLUTE_LOW,tooHigh=high!==null&&high>FLUTE_HIGH;
    const canUp=transposition.octave<1&&high!==null&&high+12<=FLUTE_HIGH,canDown=transposition.octave>-1&&low!==null&&low-12>=FLUTE_LOW;
    return <div className="reader-setting-row reader-setting-row--stack reader-key">
      {/* No "Key" label (Nov 17): the key name under it says what this is. The way back shows only once moved. */}
      {moved&&<div className="reader-row-head reader-key__back"><button type="button" className="reader-text-action" onClick={()=>setTransposition({semitones:0,octave:0})}>{zh?"回到原调":"Original key"}</button></div>}
      <div className="reader-key__stepper">
        <button type="button" aria-label={zh?"降低半音":"Down a half step"} disabled={transposition.semitones<=-6} onClick={()=>step(-1)}><PracticeIcon name="previous"/></button>
        <span aria-live="polite"><strong>{keyName(shown,zh)}</strong><small>{moveName(transposition,zh)}</small></span>
        <button type="button" aria-label={zh?"升高半音":"Up a half step"} disabled={transposition.semitones>=6} onClick={()=>step(1)}><PracticeIcon name="next"/></button>
      </div>
      <div className="view-switch panel-switch" role="group" aria-label={zh?"八度":"Octave"}>{([[0,zh?"原位":"As written"],[-1,zh?"低八度":"Octave lower"],[1,zh?"高八度":"Octave higher"]] as const).map(([value,label])=><button key={value} aria-pressed={transposition.octave===value} onClick={()=>octave(value)}>{label}</button>)}</div>
      {moved&&tooLow&&<p className="reader-setting-note">{low===B_FOOT_LOW?(zh?"最低音是 B3，需要 B 尾管。":"The lowest note is B3, so you'd need a B foot."):(zh?`最低音是 ${lowName}，比长笛的低音 C 还低。`:`The lowest note is ${lowName}, below the flute's low C.`)}{canUp&&<> <button type="button" className="reader-text-action" onClick={()=>octave(transposition.octave+1)}>{zh?"升高八度":"Move up an octave"}</button></>}</p>}
      {moved&&tooHigh&&<p className="reader-setting-note">{zh?`最高音是 ${highName}，比长笛的高音 D 还高。`:`The highest note is ${highName}, above the flute's top D.`}{canDown&&<> <button type="button" className="reader-text-action" onClick={()=>octave(transposition.octave-1)}>{zh?"降低八度":"Move down an octave"}</button></>}</p>}
    </div>;
  })();
  const viewControls=<div className="reader-view">{settings?.(readerControls)}

          <ReaderPopover label={zh?"显示设置":"View settings"} trigger={<><PracticeIcon name="view"/>{zh?"显示":"View"}</>} className="tool has-tip">
            {keyControls}
            {/* Nov 17: what shows on the music comes first, right under the key: it's what you change most. */}
            {/* The other groups in this panel are labelled; this one was a
                bare row of icons, so what the five toggles had in common was
                left for the reader to infer. */}
            <div className="reader-setting-row reader-setting-row--stack"><span>{zh?"在谱面上显示":"Show on the page"}</span>
            <div className="reader-display-options">
        <button data-tip={t.scoreViewer.noteDisplayTip} className={noteDisplay!=="off"?"tool on has-tip":"tool has-tip"} onClick={cycleNoteDisplay}><span><PracticeIcon name="noteNames"/></span>{noteDisplay==="off"?t.scoreViewer.noteDisplay:noteDisplay==="names"?t.scoreViewer.noteNames:t.scoreViewer.solfege}</button>
        {!unmetered&&<button data-tip={t.scoreViewer.rhythmDisplay} className={rhythmMode!=="off"?"tool on has-tip":"tool has-tip"} onClick={cycleRhythm}><span><PracticeIcon name="beatSticks"/></span>{rhythmMode==="off"?t.scoreViewer.rhythm:rhythmMode==="bars"?t.scoreViewer.rhythmBeats:t.scoreViewer.rhythmEighths}</button>}
        <button data-tip={t.scoreViewer.accidentalsTip} className={accidentals?"tool on has-tip":"tool has-tip"} onClick={()=>setAccidentals(!accidentals)}><span><PracticeIcon name="sharp"/></span>{t.scoreViewer.accidentals}</button>
        <button data-tip={t.scoreViewer.fingeringTip} className={fingering?"tool on has-tip":"tool has-tip"} onClick={()=>setFingering(!fingering)}><span><PracticeIcon name="fingeringKeys"/></span>{t.scoreViewer.fingering}</button>
<button data-tip={t.scoreViewer.musicalTermsTip} className={theoryEnabled?"tool on has-tip":"tool has-tip"} aria-pressed={theoryEnabled} onClick={()=>setTheoryEnabled(v=>!v)}><span><PracticeIcon name="termF"/></span>{zh?"音乐术语":"Musical terms"}</button>
        {pieceBits.length>0&&<button data-tip={zh?"把保存的难点小节标成黄色":"Shade your saved tricky bits in yellow"} className={showTricky?"tool on has-tip":"tool has-tip"} aria-pressed={showTricky} onClick={()=>setShowTricky(!showTricky)}><span><PracticeIcon name="bookmark"/></span>{zh?"难点":"Tricky bits"}</button>}</div>
            {noteDisplay!=="off"&&<div className="reader-name-style">
              <div className="view-switch panel-switch" role="group" aria-label={zh?"音名位置":"Where note names go"}><button aria-pressed={namePlace==="above"} onClick={()=>setNamePlace("above")}>{zh?"音符上方":"Above the notes"}</button><button aria-pressed={namePlace==="below"} onClick={()=>setNamePlace("below")}>{zh?"谱表下方":"Under the staff"}</button></div>
              <div className="view-switch panel-switch" role="group" aria-label={zh?"给哪些音标音名":"Which notes get a name"}><button aria-pressed={nameScope==="all"} onClick={()=>setNameScope("all")}>{zh?"每个音":"Every note"}</button><button aria-pressed={nameScope==="ledger"} data-tip={zh?"只标加线上的音，适合高音练习曲":"Only notes on ledger lines, handy for high etudes"} className="has-tip" onClick={()=>setNameScope("ledger")}>{zh?"只标加线音":"Ledger lines only"}</button></div>
            </div>}
            </div>

            <div className="reader-setting-row"><div className="reader-row-head"><span>{zh?"页面布局":"Page layout"}</span><button type="button" className="reader-text-action" title={zh?"让整页谱子适合窗口":"Make the music fit this window"} onClick={fitToPage}>{zh?"适合一页":"Fit page"}</button></div>{fitNote&&<small className="reader-fit-note" role="status">{fitNote}</small>}<div className="view-switch panel-switch" role="group" aria-label={zh?"页面布局":"Page layout"}>{[["900",zh?"竖向单页":"Portrait"],["auto",zh?"适应窗口":"Fit window"],["spread",zh?"双页":"Two pages"]].map(([value,label])=><button key={value} aria-pressed={pageWidth===value} onClick={()=>{setPageWidth(value);if(tabletReader(navigator.maxTouchPoints,Math.min(screen.width,screen.height)))try{localStorage.setItem(`${viewPrefsKey}:tablet-layout`,value)}catch{/* Keep the selected layout for this visit. */}}}>{label}</button>)}</div></div>
            {practiceTempo&&<div className="reader-setting-row"><span>{zh?"练习速度":"Practice tempo"}</span><div className="view-switch panel-switch" role="group" aria-label={zh?"练习速度":"Practice tempo"}><button aria-pressed={!practiceTempo.value} onClick={()=>practiceTempo.onChange(false)}>{zh?"隐藏":"Hidden"}</button><button aria-pressed={practiceTempo.value} onClick={()=>practiceTempo.onChange(true)}>{zh?"显示在乐谱上":"On the page"}</button></div></div>}
            {lineBreak&&<div className="reader-setting-row"><span>{zh?"换行":"Line breaks"}</span><div className="view-switch panel-switch" role="group" aria-label={zh?"换行":"Line breaks"}><button aria-pressed={!lineBreak.value} onClick={()=>lineBreak.onChange(false)}>{zh?"接续上一个":"Continue from previous"}</button><button aria-pressed={lineBreak.value} onClick={()=>lineBreak.onChange(true)}>{zh?"另起一行":"Start on a new line"}</button></div></div>}
            <label className="reader-setting-row">{zh?"音符大小":"Notation size"}<input type="range" min="0.6" max="2" step="0.05" value={sizePreference} onChange={e=>{userSizeRef.current=+e.target.value;setSizePreference(+e.target.value)}}/></label>
            <label className="reader-setting-row">{zh?"行间距":"System spacing"}<input type="range" min="4" max="40" step="1" value={systemSpacing} onChange={e=>setSystemSpacing(+e.target.value)}/></label>
            <label className="reader-setting-row">{zh?"音符间距":"Note spacing"}<input type="range" min="0.3" max="2" step="0.05" value={noteSpacing} onChange={e=>setNoteSpacing(+e.target.value)}/></label>
{/* Tools that take this piece elsewhere to practise, as tiles like "Show on the page" (never on, since each opens
                another page). Scales: Scale Studio set to this piece's own scales. */}{config.practiceGuide&&<div className="reader-setting-row reader-setting-row--stack"><span>{zh?"练习工具":"Practice tools"}</span><div className="reader-display-options"><button type="button" data-tip={zh?"在音阶练习里打开这首曲子用到的音阶":"Open the scales this piece uses in Scale Studio"} className="tool has-tip" onClick={openPieceScales}><span><PracticeIcon name="scale"/></span>{zh?"音阶":"Scales"}</button></div></div>}<button className="reader-settings-reset" onClick={()=>{/* A clean page: every "Show on the page" overlay off, not just the layout sliders, and the piece back in its own key and octave. */if(transposition.semitones||transposition.octave)setTransposition({semitones:0,octave:0});setNoteDisplay("off");setRhythmMode("off");setAccidentals(false);setFingering(false);setTheoryEnabled(false);setShowTricky(false);userSizeRef.current=.8;setSizePreference(.8);setSystemSpacing(12);setNoteSpacing(defaultNoteSpacing??(unmetered?0.82:1));/* Pinch or Ctrl-scroll zoom is part of the view too. */magnifyRef.current=1;setMagnify(1);scoreScrollRef.current?.closest<HTMLElement>(".restored-reader")?.style.setProperty("--viewer-magnify","1");setPageWidth(initialReaderLayout(tabletReader(navigator.maxTouchPoints,Math.min(screen.width,screen.height))));try{localStorage.removeItem(`${viewPrefsKey}:tablet-layout`)}catch{/* Defaults still apply for this visit. */}/* Back to the size the piece opens at: a short piece on a narrow screen opens enlarged to fit, so Restore must not leave it smaller than that. */setRefitAsk(n=>n+1)}}>{zh?"恢复默认":"Restore defaults"}</button>
          </ReaderPopover>
        </div>;
  return <main className="app-shell reader-workspace restored-reader" data-stepped={stepped||undefined} data-layout={pageWidth==="spread"&&!spreadShown?"900":pageWidth} data-annotating={annotating} data-dock={dock||closeupOpen?"true":undefined} style={{"--reader-page-width":pageWidth==="900"?"900px":"100%","--viewer-magnify":magnify} as React.CSSProperties}>
    <section className="workspace">
      <header className="topbar"><div><Link className="back has-tip" href={backHref} aria-label={backLabel?`${t.scoreViewer.back}: ${backLabel}`:t.scoreViewer.back} data-tip={backLabel||t.scoreViewer.back}><BackChevron/></Link>{(config.backName??(toolbar?undefined:title))&&<span className="back__name">{config.backName??title}</span>}{!toolbar&&<strong>{title}</strong>}</div><div><span className="topbar-toolbar-slot">{toolbar}</span>{/* No star: a score goes on one of your lists (want to learn, working on, learned). Scale Studio instead saves the panel as a set: a + that turns into a tick. */}{save?<button type="button" className="icon-btn has-tip reader-set-save" aria-pressed={save.saved} data-tip={save.saved?save.savedLabel:save.label} aria-label={save.saved?save.savedLabel:save.label} onClick={save.onToggle}>{save.saved?<CheckIcon/>:<PlusIcon/>}</button>:config.hideListStatus?null:<StatusButton id={config.listId??config.id} zh={lang==="zh"} ensureId={listEnsureId}/>}{headerActions?.(readerControls)}{/* The reader hides the studio nav, so the two controls that live there on every other page — practice tools and the account menu — come here instead, on the same row as the back link. Downloading the PDF joins them on the right (Nov 14): it is about the file, not the piece, so it sits with the other page-level icons. */}<span className="topbar-spacer"/>{headerEnd?.(readerControls)}{pdfPath&&<a className="icon-btn has-tip" href={pdfPath} download data-tip={t.scoreViewer.downloadPdf} aria-label={t.scoreViewer.downloadPdf}><DownloadIcon/></a>}<PracticeClockButton target={clockTarget}/><div id="reader-tools-slot" className="topbar-tools-slot"/><AccountMenu/></div></header>

      <div className="practice-bar"><span className="phone-more"><PhoneMore zh={zh}/></span><div className="tool-group">        <button data-tip={t.scoreViewer.markUpTip} className={annotating?"tool on coral has-tip":"tool has-tip"} onClick={()=>setAnnotating(!annotating)}><PracticeIcon name="markup"/>{t.scoreViewer.markUp}</button>
      </div>
        <div className="transport">{practiceActions}<PracticeRecorder/><div className="transport-pill"><button data-tip={t.scoreViewer.playTip(selectedMeasure)} className={playing&&!clickTrack?"tool on has-tip":"tool has-tip"} disabled={pianoLoading||closeupOpen} aria-label={playing&&!clickTrack?(lang==="zh"?"暂停":"Pause"):t.scoreViewer.play} onClick={()=>{if(clickTrackRef.current){clickTrackRef.current=false;setClickTrack(false);return}void togglePlayback()}}><PracticeIcon name={playing&&!clickTrack?"pause":"play"}/>{playing&&!clickTrack?(lang==="zh"?"暂停":"Pause"):t.scoreViewer.play}</button>{/* Everything about tempo in one group: the metronome that sounds it, the number, and the steppers. The metronome used to sit after Listen, which is what made "Listen" read as "start the metronome"; the steppers reuse the − n + shape the on-page tempo marks already use rather than a spinner. */}<div className="tempo-group"><button data-tip={t.scoreViewer.metronomeTip} className={metro&&!metroHeld?"tool on has-tip":"tool has-tip"} aria-pressed={metro&&!metroHeld} onClick={toggleClickTrack}><PracticeIcon name="metronome"/>{t.scoreViewer.metronome}</button><ReaderPopover label={zh?"节拍器选项":"Metronome options"} className="metronome-options" trigger={<ChevronIcon/>}>
            {/* Each beat divided into notes you can see: a quarter alone, two eighths, four sixteenths. Remembered per piece. */}
            <div className="reader-setting-row"><div className="reader-row-head"><span>{zh?"细分":"Subdivide"}</span></div>
              <div className="view-switch panel-switch panel-switch--glyphs metronome-subdivide" role="group" aria-label={zh?"细分":"Subdivide"}>{([1,2,3,4] as const).map(parts=><button key={parts} aria-pressed={subdivision===parts} aria-label={parts===1?(zh?"不细分":"No subdivision"):parts===2?(zh?"八分音符":"Eighths"):parts===3?(zh?"三连音":"Triplets"):(zh?"十六分音符":"Sixteenths")} onClick={()=>setSubdivision(parts)}><SubdivisionIcon parts={parts}/></button>)}</div></div>
            {/* Follow the music (the click track) or a plain steady click, without opening the tools panel. */}
            <div className="reader-setting-row"><div className="reader-row-head"><span>{zh?"节拍器":"Metronome"}</span></div>
              <div className="view-switch panel-switch" role="group" aria-label={zh?"节拍器":"Metronome"}><button aria-pressed={steadyClick} onClick={()=>setSteady(true)}>{zh?"稳定节拍":"Steady click"}</button><button aria-pressed={!steadyClick} onClick={()=>setSteady(false)}>{zh?"跟随乐谱":"Follows the music"}</button></div></div>
            {config.rememberTempo!==false&&!unmetered&&<TempoTrendSection historyKey={config.tempoHistoryKey??`piece:${id}`} zh={zh}/>}
          </ReaderPopover>{/* A div, not a label: buttons nested in a label get the label's hover applied to them as a set — hovering + lit up − too — and a tap on one activates the label, which focuses the number field and would raise the keyboard on a tablet. Only the field is labelled. */}<ToolbarTempo value={bpm} onStep={direction=>setBpm(bpm+direction)} slower={zh?"减慢":"Slower"} faster={zh?"加快":"Faster"} tip={tempoWord?t.scoreViewer.suggestedTempo(tempoWord):""} input={{'aria-label':tempoWord?`${t.scoreViewer.tempoAria}, ${tempoWord}`:t.scoreViewer.tempoAria,value:tempoDraft??(tempoKnown?(playing?liveTempo??bpm:bpm):""),onFocus:()=>setTempoDraft(String(bpm)),onChange:e=>setTempoDraft(e.target.value),onBlur:commitTempo,onKeyDown:e=>{if(e.key==="Enter")e.currentTarget.blur()}}}/></div><button className="tool has-tip reader-tap" data-tip={t.scoreViewer.tapTempo} aria-label={t.scoreViewer.tapTempo} onClick={tapTempo}><PracticeIcon name="tap"/>{zh?"打拍":"Tap"}</button></div>{accompanimentControl}
          {droneControls}
        </div>      <div className="reader-header restored-view-controls">
        {viewControls}
        <div className="reader-pages" data-mode="pages">{/* Back to the first page. A long exercise book is a lot of
            arrow presses to get home, and in scroll mode there are no
            arrows at all — this is the only way back to the top. */}
          <button className="reader-pages__top" aria-label={zh?"回到开头":"Back to top"} data-tip={zh?"回到开头":"Back to top"} disabled={pageIndex<=0&&(scoreScrollRef.current?.scrollTop??0)<8} onClick={backToTop}><PracticeIcon name="top"/></button><button aria-label={t.scoreViewer.previousPage} disabled={pageIndex<=0} onClick={()=>goToPage(pageIndex-1)}><PracticeIcon name="previous"/></button><button aria-label={t.scoreViewer.nextPage} disabled={pageIndex>=pageCount-1} onClick={()=>goToPage(pageIndex+1)}><PracticeIcon name="next"/></button><span aria-live="polite" style={shownPageTotal===null?{visibility:"hidden"}:undefined}>{(()=>{const total=shownPageTotal??rawPageTotal;return spreadPageCount?`${Math.min(pageIndex*2+1,total)}${pageIndex*2+2<=total?`-${pageIndex*2+2}`:""} / ${total}`:`${Math.min(pageIndex+1,total)} / ${total}`})()}</span><button className="tool has-tip" data-tip={focusMode?t.scoreViewer.exitFocusMode:t.scoreViewer.focusModeTip} aria-label={focusMode?t.scoreViewer.exitFocusMode:t.scoreViewer.enterFocusMode} onClick={toggleFocusMode}><PracticeIcon name={focusMode?"exitFullscreen":"fullscreen"}/></button></div>
</div>
</div>
      <div className="reader-rows">{practiceRow}<div className="markup-row" ref={setAnnotationToolbar}/></div>
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- The score is a pointer and touch surface (tap a bar, a note, a mark). Keyboard use goes through the page-level arrow keys and the toolbar buttons, so a tab stop on the engraving itself would add nothing. */}
      <div className="score-scroll" ref={scoreScrollRef}>{/* One pill per count-in bar, side by side, filling in turn: a two-bar count-in shows two. */}{countBeat!==null&&<div className="score-count-in">{Array.from({length:Math.max(1,Math.ceil(countLength/countBar))},(_,bar)=><CountInPulse key={bar} beat={countBeat>=(bar+1)*countBar?countBar:countBeat<bar*countBar?-1:countBeat-bar*countBar} total={countBar} zh={zh}/>)}</div>}<div className="score-paper engraved" data-loading={loading}>{paperTop&&!(paperTopAt&&marksLayer)&&<div className="score-paper-top" ref={paperTopRef}>{paperTop}</div>}<div className="custom-score-heading"><h1>{title.split(/(\d+)/).map((part,index)=>/^\d+$/.test(part)?<span key={index} className="score-title-number">{part}</span>:part)}</h1>{/* Two lines, not three: the composer and the work share one grey line (the composer still opens its card). */}<p className="score-byline">{config.story?<button type="button" className="score-composer" aria-expanded={!!storyCard} onClick={e=>{e.stopPropagation();setTheoryTip(null);setStoryCard(storyCard?null:{x:e.clientX,y:e.clientY})}}>{composer}</button>:<span className="score-composer">{composer}</span>}{config.subtitle&&<span className="excerpt-score-subtitle"> · {config.subtitle}</span>}{moved&&transposeInfo&&<span className="score-transposed"> · {zh?`已移调：${moveName(transposition,true)}`:`transposed ${moveName(transposition).toLowerCase()}`}</span>}</p></div>{showSpinner&&<div className="score-loading" role="status" aria-label={t.scoreViewer.engraving}/>}{error&&<div className="score-error">{error}</div>}<div ref={scoreRef} className="osmd-score" data-theory-enabled={theoryEnabled} data-note-tap={droneArmed||fingering||noteDisplay!=="off"||activeRhythmMode!=="off"||!!onPracticeNote?"on":undefined} onMouseMove={scoreMove} onMouseLeave={()=>{setFingerTip(null);setTheoryTip(null);setBeatTip(null)}} onPointerDown={scorePointerDown} onPointerMove={scorePointerMove} onPointerUp={scorePointerEnd} onPointerCancel={scorePointerEnd} onClick={scoreClick}/>{practicePinAt.length>0&&marksLayer&&createPortal(practicePinAt.map(pin=>{
        const printed=(position:number)=>scoreFactsRef.current?.measures[position-1]?.number??String(position),from=printed(pin.from),to=printed(pin.to);
        const bars=pin.from===pin.to?(zh?`第 ${from} 小节`:`bar ${from}`):(zh?`第 ${from} 至 ${to} 小节`:`bars ${from} to ${to}`),key=`${pin.from}-${pin.to}`;
        // The tempo pill's metronome loops these bars as a click track; the tally logs reps at this tempo to today's practice log.
        return <span key={key} className="passage-practice-mark" style={{left:pin.x,top:pin.y}}><TempoPill label={zh?`${bars}的速度`:`Tempo for ${bars}`} tempo={bpm} onChange={setBpm} history={`passage:${config.id}:${key}`} sounding={soundingPin===key&&(steadyClick?metro&&!metroHeld&&!playing:rangeMode==="click")} onSound={()=>{setSoundingPin(key);loopRangeClicks(pin)}}/><RepPill item={{key:`passage:${config.id}:${key}`,title:zh?`${title} ${bars}`:`${title}, ${bars}`,kind:"piece"}} tempo={bpm} zh={zh}/><CloseButton className="passage-practice-mark__close" label={zh?"收起速度和计数":"Hide tempo and count"} onClick={()=>{if(rangeMode==="click"&&soundingPin===key)stopPlayback();setPracticePins(practicePins.filter(p=>!samePin(p,pin)))}}/></span>;
      }),marksLayer)}{scoreMarks&&marksLayer&&createPortal(scoreMarks({root:scoreRef.current,version:layoutVersion,magnify,controls:readerControls}),marksLayer)}{ladder&&ladderAt&&marksLayer&&createPortal(<TempoLadderCard key={`${ladder.key}:${ladder.start}:${ladder.target}`} options={ladder} tempo={bpm} zh={zh} style={{left:ladderAt.x,top:ladderAt.y,transform:ladderAt.below?"none":undefined}}
        rep={{key:ladder.key,title:ladder.title,kind:ladder.key.startsWith("tricky:")?"tricky-bit":"piece"}} onTempo={ladderTempo} onClose={closeLadder}/>,marksLayer)}{paperTop&&paperTopAt&&marksLayer&&createPortal(<div className="score-paper-top score-paper-top--beside-tempo" ref={paperTopRef} style={{left:paperTopAt.x,top:paperTopAt.y}}>{paperTop}</div>,marksLayer)}<AnnotationLayer key={memoryId} id={memoryId} active={annotating} layoutReady={!loading} layoutVersion={layoutVersion} toolbar={annotationToolbar} zh={zh} onClose={()=>setAnnotating(false)} zoom={magnify} onZoom={zoomAnnotations}/>
      </div>{droneArmed&&droneHint&&<div className="drone-hint" role="status">{t.scoreViewer.droneTip}</div>}{notice&&<div className="drone-hint" role="status">{notice}</div>}{follow.showResume&&<ResumeFollowingPill direction={follow.direction} zh={zh} onResume={follow.resume}/>}{!ladder&&rangeBarAt&&isRange&&!(closeup&&selection&&closeup.from===selection.from&&closeup.to===selection.to)&&<div className="range-bar" role="toolbar" aria-label={zh?"所选小节":"Selected bars"} style={{left:rangeBarAt.x+rangeBarNudge.x,top:rangeBarAt.y+rangeBarNudge.y}} onPointerDown={dragRangeBar} onClickCapture={e=>{if(rangeBarDragged.current){rangeBarDragged.current=false;e.preventDefault();e.stopPropagation()}}} onKeyDown={e=>{if(e.key==="Enter"||e.key===" ")e.stopPropagation()}} onClick={e=>e.stopPropagation()}>{/* Icons only, each named by its tooltip. ▶ plays just these bars once; Listen in the toolbar plays on from them. */}<button type="button" className={rangeMode==="once"?"has-tip on":"has-tip"} data-tip={rangeMode==="once"?(zh?"停止":"Stop"):(zh?"播放所选小节":"Play selection")} aria-label={rangeMode==="once"?(zh?"停止":"Stop"):(zh?"播放所选小节":"Play selection")} onClick={()=>playRange(false)}><PracticeIcon name={rangeMode==="once"?"pause":"play"}/></button><button type="button" className={rangeMode==="loop"?"has-tip on":"has-tip"} data-tip={zh?"循环所选小节":"Loop selection"} aria-label={zh?"循环所选小节":"Loop selection"} aria-pressed={rangeMode==="loop"} onClick={()=>playRange(true)}><PracticeIcon name="loop"/></button>{config.practiceGuide&&<button type="button" className="has-tip" data-tip={zh?"近看":"Close-up"} aria-label={zh?"近看所选小节":"Close-up of selected bars"} onClick={openCloseup}><PracticeIcon name="zoom"/></button>}{config.practiceGuide&&(()=>{const saved=!!selection&&trickyBits.some(bit=>bit.id===bitId(config.id,selection.from,selection.to)),label=saved?(zh?"已存入精练小节，点按移除":"Saved to Tricky bits. Tap to remove"):(zh?"存入精练小节":"Save to Tricky bits");return <button type="button" className={saved?"has-tip on":"has-tip"} data-tip={label} aria-label={label} aria-pressed={saved} onClick={toggleTrickyBit}><PracticeIcon name={saved?"bookmarkFilled":"bookmark"}/></button>})()}{config.practiceGuide&&selection&&(()=>{const on=practicePins.some(p=>samePin(p,selection)),label=on?(zh?"收起速度和计数":"Hide tempo and count"):(zh?"为这几小节加速度和计数":"Tempo and count for these bars");return <button type="button" className={on?"has-tip on":"has-tip"} data-tip={label} aria-label={label} aria-pressed={on} onClick={()=>setPracticePins(on?practicePins.filter(p=>!samePin(p,selection)):[...practicePins,{from:selection.from,to:selection.to}])}><PracticeIcon name="tempo"/></button>})()}{config.practiceGuide&&selection&&(()=>{const bit=trickyBits.find(entry=>entry.id===bitId(config.id,selection.from,selection.to));return <ReaderPopover className="has-tip" label={zh?"速度阶梯":"Tempo ladder"} trigger={<PracticeIcon name="ladder"/>} open={ladderSetupOpen} onOpenChange={setLadderSetupOpen}><TempoLadderSetup key={`${selection.from}-${selection.to}`} initial={{start:bpm,target:bit?.goal&&bit.goal>bpm?bit.goal:bpm+10}} zh={zh} onStart={startLadder}/></ReaderPopover>})()}</div>}{aside&&<div className="score-aside">{aside}</div>}</div>{stage&&<div className="reader-stage">{typeof stage==="function"?stage({fingering}):stage}</div>}{(dock||closeupOpen)&&<div className="reader-dock">{closeup&&<PassageGuide key={`${closeup.from}-${closeup.to}`} rhythm={passageRhythm(closeup.from,closeup.to)} xml={guideXml.current} events={sequenceRef.current.events.slice(sequenceRef.current.measureStarts[closeup.from-1]??0,sequenceRef.current.measureStarts[closeup.to]??sequenceRef.current.events.length)} from={closeup.from} to={closeup.to} numbers={closeup.numbers} quarterBpm={bpm*(config.pulsePerMeasure?((scoreFactsRef.current?.measures[closeup.from-1]?.beats??4)*4/(scoreFactsRef.current?.measures[closeup.from-1]?.beatType??4)):tempoSectionAt(closeup.from)?.beat??1)} sempreStaccato={config.sempreStaccatoFromMeasure!==undefined&&closeup.from>=config.sempreStaccatoFromMeasure} title={title} initialDisplay={{names:noteDisplay,accidentals,rhythm:activeRhythmMode!=="off"}} onClose={()=>setCloseup(null)}/>}{dock}</div>}

    </section>{theoryTip&&<div className="theory-tip" style={clampTip(theoryTip.x,theoryTip.y,280,150,"below")}><strong>{theoryTip.title}</strong><p>{theoryTip.text}</p></div>}{storyCard&&config.story&&<StoryCard composer={composer} title={title} story={config.story} zh={zh} style={clampTip(storyCard.x,storyCard.y,340,260,"below")} onClose={()=>setStoryCard(null)}/>}{beatTip&&!fingerTip&&<div className="beat-tip" role="tooltip" style={{left:beatTip.x,top:beatTip.y}}>{beatTip.text}</div>}{fingerTip&&<div className={fingering?"flute-tip finger-chart":"flute-tip note-info-tip"} style={clampTip(fingerTip.x,fingerTip.y,fingering?262:200,fingering?(fingeringsForMidi(midiForPitch(fingerTip.pitch))?.fingerings.length??1)*66+18:56,"above")}>{(noteDisplay!=="off"||fingering)&&<strong>{noteDisplay==="solfege"?fingerTip.solfege:fingerTip.name}<sup>{fingerTip.octave}</sup></strong>}{fingering&&(()=>{
        // Every way to play the note, each with its name, drawn on the card itself: nothing to click, so the card can close the moment the pointer moves on.
        const entry=fingeringsForMidi(midiForPitch(fingerTip.pitch));
        if(!entry)return <div className="finger-diagram"><em className="finger-diagram__none">{t.scoreViewer.noFingering}</em></div>;
        const several=entry.fingerings.length>1;
        return <div className="finger-all">{entry.fingerings.map((fingeringOption,i)=><div className="finger-diagram" key={i}>{several&&fingeringOption.label&&<small className="finger-diagram__label">{zh&&fingeringOption.zhLabel?fingeringOption.zhLabel:fingeringOption.label}</small>}<FluteDiagramMini pressed={fingeringOption.keys}/></div>)}</div>;
      })()}</div>}</main>
}
