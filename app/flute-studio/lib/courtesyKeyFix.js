/**
 * OSMD always ends a line with a courtesy key signature (and the naturals that cancel the old one) when the next line
 * starts in a new key, and has no setting for it. In a book where every key starts its own line (Melodies, Nov 23,
 * "maybe dont need this thing at the end") that is a clutter of signs at the end of every line, so a score can turn it
 * off. Time-signature courtesies go with it there; library pieces keep OSMD's own behaviour (off by default).
 */
let courtesyOff=false;
export function setCourtesyKeys(on){courtesyOff=!on}

const patched=new WeakSet();
export function installCourtesyKeyFix(MusicSystemBuilder){
  const proto=MusicSystemBuilder?.prototype;
  if(!proto||patched.has(proto)||typeof proto.checkAndCreateExtraInstructionMeasure!=="function")return;
  patched.add(proto);
  const original=proto.checkAndCreateExtraInstructionMeasure;
  proto.checkAndCreateExtraInstructionMeasure=function(...args){
    if(courtesyOff)return;
    return original.apply(this,args);
  };
}
