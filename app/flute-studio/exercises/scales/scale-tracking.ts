import {groupsApply,ranges,type ScaleBlock,type ScaleRange,type ScaleSpan,type ScaleGroupSize} from './scale-score';

export const SCALE_TEMPO_KEY='cookie:scale-book:tempos:v1';
/**
 * The shared scale tempos from their saved text: scale ids with a tempo of 40 to 220. Old four-part ids
 * (scale-book:major:<key>:<range>, all major scales) are re-pointed at the five-part id. Null when the text cannot be
 * read at all, so a page knows not to save over it (Nov 26).
 */
export function parseScaleTempos(text:string|null):Record<string,number>|null{
  let saved:unknown;
  try{saved=JSON.parse(text||'{}')}catch{return null}
  if(!saved||typeof saved!=='object'||Array.isArray(saved))return null;
  return Object.fromEntries(Object.entries(saved)
    .filter(([id,n])=>id.startsWith('scale-book:')&&typeof n==='number'&&Number.isFinite(n)&&n>=40&&n<=220)
    .map(([id,n])=>{const parts=id.split(':');return parts.length===4?[`scale-book:${parts[1]}:scale:${parts[2]}:${parts[3]}`,n]:[id,n]})) as Record<string,number>;
}
export function scaleTrackingId(block:Pick<ScaleBlock,'type'|'form'|'key'>,range:ScaleRange,span:ScaleSpan,groups:ScaleGroupSize){
  const rangeId=range==='custom'?`custom-${Math.min(span.low,span.high)}-${Math.max(span.low,span.high)}`:range;
  return `scale-book:${block.type}:${block.form}${groups!==1&&groupsApply(block.form)?`-in${groups}`:''}:${block.key.id}:${rangeId}`;
}
/** Use the same range fallback as Scale Studio: wider ranges can lend a tempo to narrower ones. */
export function scaleTrackedTempo(block:Pick<ScaleBlock,'type'|'form'|'key'>,range:ScaleRange,span:ScaleSpan,groups:ScaleGroupSize,store:Record<string,number>){
  const order=ranges.map(r=>r.id);
  for(let i=order.indexOf(range);i<order.length;i++){
    const value=store[scaleTrackingId(block,order[i],span,groups)];
    if(value)return value;
  }
  return 60;
}
