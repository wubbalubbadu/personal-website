/**
 * Reading aids (note names, accidentals, fingering, beat sticks), per piece on top of a default (decided October 21,
 * 2026). Changing an aid in a piece keeps it for that piece and also makes it the default, so a piece you have not
 * set yet opens the way you last read; a piece you did set keeps its own. Pieces and exercise books have separate
 * defaults (sixteenth runs and repertoire are read differently).
 *
 * They travel in a transfer code (they are about you, not the screen), which is why they left the device-only
 * `cookie:reader-view:*` keys. Until a kind has a default here, it is taken from that older key, so nothing resets.
 * Stored as {defaults:{piece,exercise}, pieces:{[scoreId]: aids}}; a transfer merges it field by field.
 */
/** namePlace "above" | "below" the staff (below by default since Dec 6); nameScope "all" | "ledger" (ledger-line notes only). Older saves have neither. */
export type ReadingAids={noteDisplay:string;accidentals:boolean;fingering:boolean;rhythmMode:string;namePlace?:string;nameScope?:string};
export type AidsKind="piece"|"exercise";
type Stored={defaults?:Partial<Record<AidsKind,ReadingAids>>;pieces?:Record<string,ReadingAids>};

export const READING_AIDS_KEY="cookie:reading-aids:v1";
const legacyKey=(kind:AidsKind)=>`cookie:reader-view:${kind}:v1`;

/** Only the aids, each of the right type; anything else is dropped. Null when nothing is usable. */
function aidsFrom(value:unknown):ReadingAids|null{
  if(!value||typeof value!=="object")return null;
  const v=value as Record<string,unknown>;
  if(typeof v.noteDisplay!=="string"&&typeof v.accidentals!=="boolean"&&typeof v.fingering!=="boolean"&&typeof v.rhythmMode!=="string")return null;
  return {noteDisplay:typeof v.noteDisplay==="string"?v.noteDisplay:"off",accidentals:v.accidentals===true,fingering:v.fingering===true,
    // The old counting mode is gone: a saved "counts" now shows the beat sticks.
    rhythmMode:typeof v.rhythmMode==="string"?(v.rhythmMode==="off"?"off":v.rhythmMode==="eighths"?"eighths":"bars"):"off",
    namePlace:v.namePlace==="above"?"above":"below",nameScope:v.nameScope==="ledger"?"ledger":"all"};
}
const isPlain=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==="object"&&!Array.isArray(value);
/**
 * The stored aids, each part kept only if it is a plain object (a damaged part would otherwise be spread into junk
 * keys on the next save). Null when the text cannot be read: then nothing is written over it, so every piece's own
 * aids survive until it is fixed or a transfer brings a good copy.
 */
export function parseAidsStore(text:string|null):Stored|null{
  let value:unknown;
  try{value=JSON.parse(text||"{}")}catch{return null}
  if(!isPlain(value))return null;
  return {...(isPlain(value.defaults)?{defaults:value.defaults as Stored["defaults"]}:{}),...(isPlain(value.pieces)?{pieces:value.pieces as Stored["pieces"]}:{})};
}
function read():Stored|null{try{return parseAidsStore(localStorage.getItem(READING_AIDS_KEY))}catch{return null}}

/**
 * Dec 6: note names go under the staff by default (flute music sits high, so names above climb over ledger lines and
 * beams and hop from note to note; under the staff they read as one steady row). Every save records a placement
 * whether or not it was chosen, so a saved "above" is not a choice: once per device, saved "above" turns to "below".
 * Choosing Above the notes after that sticks as before.
 */
const NAMES_UNDER_KEY="cookie:reading-aids:names-under";
export function moveNamesUnder(stored:Stored):Stored{
  const flip=(aids:ReadingAids|undefined)=>aids&&isPlain(aids)&&aids.namePlace==="above"?{...aids,namePlace:"below"}:aids;
  const defaults=stored.defaults?Object.fromEntries(Object.entries(stored.defaults).map(([kind,aids])=>[kind,flip(aids)])):undefined;
  const pieces=stored.pieces?Object.fromEntries(Object.entries(stored.pieces).map(([id,aids])=>[id,flip(aids)])):undefined;
  return {...stored,...(defaults?{defaults:defaults as Stored["defaults"]}:{}),...(pieces?{pieces:pieces as Stored["pieces"]}:{})};
}
function migrateOnce(){
  try{
    if(localStorage.getItem(NAMES_UNDER_KEY))return;
    const stored=read();
    if(stored)localStorage.setItem(READING_AIDS_KEY,JSON.stringify(moveNamesUnder(stored)));
    localStorage.setItem(NAMES_UNDER_KEY,"1");
  }catch{/* tried again next visit */}
}

/** This piece's aids: its own if it has them, else the default for its kind, else the older reader key, else null. */
export function readAids(scoreId:string,kind:AidsKind):ReadingAids|null{
  migrateOnce();
  const stored=read()??{};
  const own=aidsFrom(stored.pieces?.[scoreId]);if(own)return own;
  const fallback=aidsFrom(stored.defaults?.[kind]);if(fallback)return fallback;
  try{return aidsFrom(JSON.parse(localStorage.getItem(legacyKey(kind))||"null"))}catch{return null}
}

export function saveAids(scoreId:string,kind:AidsKind,aids:ReadingAids){
  migrateOnce();
  const stored=read();
  if(!stored)return;
  const next:Stored={...stored,defaults:{...stored.defaults,[kind]:aids},pieces:{...stored.pieces,[scoreId]:aids}};
  try{localStorage.setItem(READING_AIDS_KEY,JSON.stringify(next))}catch{/* this visit only */}
}
