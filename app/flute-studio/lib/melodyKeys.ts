/**
 * Melodies through the keys: which keys a short melody is shown in, and at which octave.
 *
 * A melody is written once, in one key. It is shown moving up by half steps from that key while its top note stays in
 * the chosen range, then back from the written key moving down by half steps while its bottom note does (Nov 23, her
 * ask: up, then down from the original pitch, and keep going down, not just once). Keys can repeat an octave apart
 * (D major on the way up and on the way down); the range (Scale Studio's, in Customize) sets how far each way goes. *
 * Shared by the local uploader (tools/melody-uploader.mjs serves it with the types stripped) and the studio, so
 * both agree on which keys exist. Keep it free of imports other than ./transpose.
 */
import {FLUTE_HIGH,FLUTE_LOW} from "./transpose";

/** One key of a melody: semitones from the written key (up first, then down below it) and an octave shift (-1, 0 or 1). */
export type MelodyKey={semitones:number;octave:number};

/**
 * The octave shift that keeps a transposed melody playable, or null when no shift does.
 * `low` and `high` are the lowest and highest written pitch (MIDI, middle C = 60) after moving up, before any
 * octave shift. The flute reads C4 (60) to D7 (98).
 */
export function fitToFlute(low:number,high:number):number|null{
  const fits=(shift:number)=>low+12*shift>=FLUTE_LOW&&high+12*shift<=FLUTE_HIGH;
  // Keep the melody where it was written when it fits; otherwise the nearer octave down, then up.
  for(const shift of [0,-1,1])if(fits(shift))return shift;
  return null;
}

/** Low and high notes (MIDI) a melody may reach: the flute's own range by default. */
export type MelodySpan={low:number;high:number};
export const FLUTE_SPAN:MelodySpan={low:FLUTE_LOW,high:FLUTE_HIGH};

/**
 * The keys for a melody whose written range is `low` to `high`, in the order they are shown: as written, up by half
 * steps while the top note stays inside `span`, then down by half steps from the written key while the bottom note
 * does. When the written key itself doesn't fit the span, the whole walk starts an octave down (or up) if that does.
 */
export function melodyKeys(low:number,high:number,span:MelodySpan=FLUTE_SPAN):Array<MelodyKey&{fits:boolean}>{
  const fits=(shift:number)=>low+shift>=span.low&&high+shift<=span.high;
  const octave=[0,-1,1].find(o=>fits(12*o));
  if(octave===undefined)return [{semitones:0,octave:0,fits:false}];
  const base=12*octave,out:Array<MelodyKey&{fits:boolean}>=[];
  for(let up=0;fits(base+up);up++)out.push({semitones:up,octave,fits:true});
  for(let down=-1;fits(base+down);down--)out.push({semitones:down,octave,fits:true});
  return out;
}

/** Up first (as written, then higher), then down (nearest first): the order melodyKeys shows keys in. */
export function keyOrder(a:MelodyKey,b:MelodyKey){
  const rank=(k:MelodyKey)=>k.semitones>=0?k.semitones:100-k.semitones;
  return rank(a)-rank(b);
}
