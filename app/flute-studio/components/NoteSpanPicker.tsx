"use client";
import {useState} from "react";
import {SCALE_HIGHEST_MIDI,SCALE_LOWEST_MIDI,SCALE_OCTAVES,SCALE_PITCH_CLASSES,midiForNote,octaveOfMidi,pitchClassOfMidi,scaleNoteName,type ScaleSpan} from "../exercises/scales/scale-score";
import "../exercises/scales/scale-book.css";

/**
 * Lowest and highest note of a custom range: two buttons that each open an octave select and a key grid. Scale
 * Studio's Custom range first; shared with Daily exercises' Range (Nov 23) so both pick notes the same way.
 */
export function NoteSpanPicker({span,onChange,zh}:{span:ScaleSpan;onChange:(update:(current:ScaleSpan)=>ScaleSpan)=>void;zh:boolean}){
  const [editingEdge,setEditingEdge]=useState<"low"|"high"|null>(null);
  return <div className="scale-book__note-pickers">
            {([["low",zh?"最低音":"Lowest"],["high",zh?"最高音":"Highest"]] as ["low"|"high",string][]).map(([edge,label])=>{
              const value=span[edge],isOpen=editingEdge===edge;
              const choose=(midi:number)=>onChange((current:ScaleSpan)=>({...current,[edge]:Math.max(SCALE_LOWEST_MIDI,Math.min(SCALE_HIGHEST_MIDI,midi))}));
              return <div key={edge} className="scale-book__note-picker">
                <button type="button" className="scale-book__note-current" aria-expanded={isOpen} onClick={()=>setEditingEdge(isOpen?null:edge)}>
                  <span>{label}</span><b>{scaleNoteName(value)}</b>
                </button>
                {isOpen&&<div className="scale-book__note-grid-wrap">
                  <label className="scale-book__octave">
                    <span>{zh?"八度":"Octave"}</span>
                    <select value={octaveOfMidi(value)} onChange={e=>choose(midiForNote(+e.target.value,pitchClassOfMidi(value)))}>
                      {SCALE_OCTAVES.map(octave=><option key={octave} value={octave}>{octave}</option>)}
                    </select>
                  </label>
                  <div className="scale-book__note-grid key-grid" role="group" aria-label={label}>
                    {SCALE_PITCH_CLASSES.map(({pc,label:name})=>{
                      const midi=midiForNote(octaveOfMidi(value),pc);
                      const reachable=midi>=SCALE_LOWEST_MIDI&&midi<=SCALE_HIGHEST_MIDI;
                      return <button type="button" key={pc} disabled={!reachable}
                        className={pc===pitchClassOfMidi(value)?"scale-book__chip selected":"scale-book__chip"}
                        aria-pressed={pc===pitchClassOfMidi(value)}
                        onClick={()=>{choose(midi);setEditingEdge(null)}}>{name}</button>;
                    })}
                  </div>
                </div>}
              </div>;
            })}
          </div>;
}
