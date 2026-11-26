/**
 * A saved custom range (Long tones, Scale Studio, Daily exercises), read safely (Nov 26). The pickers keep both ends
 * inside the flute's range, but a damaged saved value skipped that: {low:0,high:100000} would ask the score for
 * thousands of notes. Both ends are rounded and kept inside lowest to highest; their order is left alone, since
 * each page already sorts them. Null when it is not two numbers.
 */
export function savedSpan(value:unknown,lowest=59,highest=98):{low:number;high:number}|null{
  if(!value||typeof value!=="object")return null;
  const {low,high}=value as {low?:unknown;high?:unknown};
  if(typeof low!=="number"||typeof high!=="number"||!Number.isFinite(low)||!Number.isFinite(high))return null;
  const fit=(midi:number)=>Math.max(lowest,Math.min(highest,Math.round(midi)));
  return {low:fit(low),high:fit(high)};
}
