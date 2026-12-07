'use client';
import { EngravedNote } from '../components/EngravedNote';
import { staffBoxStyle } from '../fingerings/NotePicker';

/** The trill engraved in a `.chart-staff` box sized for its octave's highest note (see staffBoxStyle). */
export default function TrillNotation({base,upper,highestStep,drag}:{base:string;upper:string;highestStep:number;drag?:React.HTMLAttributes<HTMLDivElement>}) {
  return <div className={drag?"chart-staff chart-staff--trill chart-staff--draggable":"chart-staff chart-staff--trill"} style={staffBoxStyle(highestStep)} {...drag}><EngravedNote pitch={base} auxiliary={upper} width={400} fixedPlace/></div>;
}
