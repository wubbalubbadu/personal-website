'use client';
import {useState} from 'react';
import {usePhoneNotation} from './usePhoneNotation';
import TrebleClef from './TrebleClef';
import QuarterNote from './QuarterNote';
import {noteY,SOLFEGE,ledgerLines} from './model';
import {notationPitch} from './sequence';
export default function LedgerExplorer({zh,onHear}:{zh:boolean;onHear:(midi:number)=>void}){
  const phone=usePhoneNotation(),width=phone?560:760;
  // Opens on middle C and its ledger line, the note the narration names. Nothing moves until the learner does: the
  // 650 / 1350 ms auto-slide was removed Nov 20 (theory principle 6, decision 28).
  const [start,setStart]=useState(-2),[active,setActive]=useState<number|null>(null);
  return <div className="ledger-explorer"><svg className="sequence-staff" viewBox={`0 40 ${width} 245`} preserveAspectRatio="xMidYMax meet" role="group" aria-label={zh?'延伸五线谱':'Extend the staff'}>
    {[0,2,4,6,8].map(p=><line key={p} x1="55" x2={width-55} y1={noteY(p)} y2={noteY(p)} className="sequence-line"/>)}<TrebleClef/>
    {Array.from({length:20},(_,i)=>i-4).map(p=>{const pitch=notationPitch(p),visible=p>=start&&p<start+8;return <g key={p} aria-hidden={!visible} role={visible?'button':undefined} tabIndex={visible?0:-1} aria-label={`${pitch.name}${pitch.octave}`} className={`sequence-note ${visible?'is-visible':''} ${active===p?'is-playing':''}`} style={{transform:`translate(${phone?160+(p-start)*48:200+(p-start)*65}px,${noteY(p)}px)`}} onClick={()=>{setActive(p);onHear(pitch.midi)}} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setActive(p);onHear(pitch.midi)}}}>
      <circle className="sequence-hit" r="26"/>{ledgerLines(p).map(line=><line key={line} x1="-24" x2="24" y1={noteY(line)-noteY(p)} y2={noteY(line)-noteY(p)} className="sequence-ledger"/>)}<QuarterNote down={p>=4}/><text className="sequence-note-name is-visible" y={256-noteY(p)}>{pitch.name}<tspan x="0" dy="19">{SOLFEGE[pitch.name]}</tspan></text>
    </g>})}
  </svg><label className="ledger-slider"><span>{zh?'更低':'Lower'}</span><input type="range" min="-4" max="6" step="1" value={start} aria-label={zh?'探索更低或更高的音':'Explore lower or higher notes'} onChange={e=>{setStart(Number(e.target.value));setActive(null)}}/><span>{zh?'更高':'Higher'}</span></label></div>;
}
