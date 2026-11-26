import {type ArticulationSelection,type RhythmChoice,defaultArticulationSelection,divisionsPerQuarter,resolveArticulation,resolveArticulationPattern,resolveRhythm,isMixedArticulation,marksStaccato} from "../../components/notePatterns";

export const majorKeys = [
  {id:"C",label:"C",pc:0,fifths:0,step:0},
  {id:"Db",label:"D♭",pc:1,fifths:-5,step:1},
  {id:"D",label:"D",pc:2,fifths:2,step:1},
  {id:"Eb",label:"E♭",pc:3,fifths:-3,step:2},
  {id:"E",label:"E",pc:4,fifths:4,step:2},
  {id:"F",label:"F",pc:5,fifths:-1,step:3},
  {id:"Gb",label:"G♭",pc:6,fifths:-6,step:4},
  {id:"G",label:"G",pc:7,fifths:1,step:4},
  {id:"Ab",label:"A♭",pc:8,fifths:-4,step:5},
  {id:"A",label:"A",pc:9,fifths:3,step:5},
  {id:"Bb",label:"B♭",pc:10,fifths:-2,step:6},
  {id:"B",label:"B",pc:11,fifths:5,step:6},
] as const;
export type MajorKey=typeof majorKeys[number];
export const ranges=[
  {id:"one",label:"One octave",zh:"一个八度"},
  {id:"two",label:"Two octaves",zh:"两个八度"},
  {id:"standard",label:"Low C to high C",zh:"低音 C 至高音 C",notes:"C4 to C7"},
  {id:"full",label:"Low B to high D",zh:"低音 B 至高音 D",notes:"B3 to D7"},
  {id:"custom",label:"Custom",zh:"自定义"},
] as const;

/** The two ends of a custom range, as MIDI numbers. */
export type ScaleSpan={low:number;high:number};
/** What the flute can reach, so a picker cannot ask for the impossible. */
export const SCALE_LOWEST_MIDI=59;
export const SCALE_HIGHEST_MIDI=98;
export const DEFAULT_SCALE_SPAN:ScaleSpan={low:60,high:96};

/* Picking a custom range by note name rather than by dragging a slider
   through forty semitones. Kept here rather than imported from the long
   tone module so the two exercises do not share a moving part. */
export const SCALE_PITCH_CLASSES=[
  {pc:0,label:"C"},{pc:1,label:"C♯"},{pc:2,label:"D"},{pc:3,label:"E♭"},
  {pc:4,label:"E"},{pc:5,label:"F"},{pc:6,label:"F♯"},{pc:7,label:"G"},
  {pc:8,label:"A♭"},{pc:9,label:"A"},{pc:10,label:"B♭"},{pc:11,label:"B"},
] as const;
export const SCALE_OCTAVES=[3,4,5,6,7] as const;
export const midiForNote=(octave:number,pc:number)=>(octave+1)*12+pc;
export const octaveOfMidi=(midi:number)=>Math.floor(midi/12)-1;
export const pitchClassOfMidi=(midi:number)=>((midi%12)+12)%12;
export const scaleNoteName=(midi:number)=>
  `${SCALE_PITCH_CLASSES[pitchClassOfMidi(midi)].label}${octaveOfMidi(midi)}`;
export type ScaleRange=typeof ranges[number]["id"];
/**
 * Where a scale begins. "tonic" is the classroom shape — tonic up to the
 * top, down to the bottom, back to the tonic. "lowest" runs the span
 * straight: bottom to top and back, which is how a lot of players
 * actually practise a full-range scale.
 *
 * Only affects the `scale` form; arpeggios and the interval forms already
 * walk their span from the bottom.
 */
export type ScaleStart="tonic"|"lowest";
export type ScaleNote={step:string;alter:number;octave:number;midi:number};
const letters="CDEFGAB",naturals=[0,2,4,5,7,9,11];

/**
 * A scale type is a set of semitone offsets from the tonic, plus the
 * letter-name each of those degrees is spelled with.
 *
 * `letters` is what keeps the model honest once scales stop having seven
 * notes. A diatonic scale's Nth degree is always the Nth letter, so the
 * two used to be the same number; a chromatic scale has twelve degrees
 * across seven letters (C C♯ D D♯ E F …), so the mapping has to be stated.
 * Whole-tone, diminished and augmented scales are the same story with
 * different counts. Everything downstream — range in octaves, arpeggios,
 * the interval forms — is derived from `intervals.length` rather than a
 * hardcoded 7.
 *
 * `descending` carries a second spelling used only on the way down:
 * melodic minor genuinely changes pitch there, while a chromatic scale
 * keeps the same pitches and just re-spells them (sharps up, flats down),
 * which is why intervals and letters are overridable independently.
 *
 * `chord` names the degrees an arpeggio takes; `reach` says how many
 * degrees away the interval forms look. Both are in degrees, so on a
 * seven-note scale `thirds: 2` really is a third, and on the twelve-note
 * chromatic `thirds: 3` is a minor third.
 */
const diatonicLetters=[0,1,2,3,4,5,6] as const;
/**
 * How far the interval forms reach, in degrees of the type's own set.
 *
 * On a seven-note scale a "third" is two degrees away, so these are just
 * 1..6. On the twelve-note chromatic a degree is a semitone, so the sizes
 * are named outright — and they are chosen to be closed under inversion
 * (2+10, 3+9, 5+7 all make 12), which means the sixths exercise is the
 * thirds exercise turned upside down and the sevenths is the seconds.
 * That is what keeps the whole family feeling like one set of exercises
 * rather than seven unrelated ones.
 *
 * The octave is deliberately absent: it is always one full octave of
 * whatever the type is, which is `intervals.length` degrees, so deriving
 * it beats restating it per type and getting it wrong on the six- and
 * eight-note scales.
 */
const diatonicReach={seconds:1,thirds:2,fourths:3,fifths:4,sixths:5,sevenths:6} as const;
const chromaticReach={seconds:2,thirds:3,fourths:5,fifths:7,sixths:9,sevenths:10} as const;
export const scaleTypes=[
  {id:"major",label:"Major",zh:"大调",intervals:[0,2,4,5,7,9,11],letters:diatonicLetters,descending:null,mode:"major",chord:[0,2,4],reach:diatonicReach,openSignature:false},
  {id:"natural",label:"Natural Minor",zh:"自然小调",intervals:[0,2,3,5,7,8,10],letters:diatonicLetters,descending:null,mode:"minor",chord:[0,2,4],reach:diatonicReach,openSignature:false},
  {id:"harmonic",label:"Harmonic Minor",zh:"和声小调",intervals:[0,2,3,5,7,8,11],letters:diatonicLetters,descending:null,mode:"minor",chord:[0,2,4],reach:diatonicReach,openSignature:false},
  {id:"melodic",label:"Melodic Minor",zh:"旋律小调",intervals:[0,2,3,5,7,9,11],letters:diatonicLetters,descending:{intervals:[0,2,3,5,7,8,10],letters:diatonicLetters},mode:"minor",chord:[0,2,4],reach:diatonicReach,openSignature:false},
  // Chromatic: sharps going up, flats coming down — the standard spelling,
  // and the reason `descending` can override letters without touching
  // pitch. No key signature: every accidental is written out, which is how
  // a chromatic scale is engraved whatever key it starts on.
  // A degree here is a semitone, so chromaticReach spells real intervals:
  // C–D, C–E♭, C–F, C–G, C–A, C–B♭, C–C.
  {id:"chromatic",label:"Chromatic",zh:"半音阶",intervals:[0,1,2,3,4,5,6,7,8,9,10,11],letters:[0,0,1,1,2,3,3,4,4,5,5,6],descending:{intervals:null,letters:[0,1,1,2,2,3,4,4,5,5,6,6]},mode:"major",chord:[0,4,7],reach:chromaticReach,openSignature:true},
  {id:"wholeTone",label:"Whole tone",zh:"全音阶",intervals:[0,2,4,6,8,10],letters:[0,1,2,3,4,5],descending:null,mode:"major",chord:[0,2,4],reach:diatonicReach,openSignature:true},
  // Whole-half diminished, and the arpeggio that belongs to it is the
  // diminished seventh — four notes, not three.
  {id:"diminished",label:"Diminished",zh:"减音阶",intervals:[0,2,3,5,6,8,9,11],letters:[0,1,2,3,4,5,5,6],descending:null,mode:"major",chord:[0,2,4,6],reach:diatonicReach,openSignature:true},
  {id:"augmented",label:"Augmented",zh:"增音阶",intervals:[0,3,4,7,8,11],letters:[0,2,2,4,5,6],descending:null,mode:"major",chord:[0,2,4],reach:diatonicReach,openSignature:true},
  // Ionian and Aeolian are already offered as major and natural minor.
  // The modal signatures are offsets on the circle of fifths from the
  // tonic's major signature; their tonic stays the selected key.
  {id:"dorian",label:"Dorian",zh:"多利亚调式",intervals:[0,2,3,5,7,9,10],letters:diatonicLetters,descending:null,mode:"major",chord:[0,2,4],reach:diatonicReach,openSignature:false,modeFifthsOffset:-2},
  {id:"phrygian",label:"Phrygian",zh:"弗里吉亚调式",intervals:[0,1,3,5,7,8,10],letters:diatonicLetters,descending:null,mode:"major",chord:[0,2,4],reach:diatonicReach,openSignature:false,modeFifthsOffset:-4},
  {id:"lydian",label:"Lydian",zh:"利底亚调式",intervals:[0,2,4,6,7,9,11],letters:diatonicLetters,descending:null,mode:"major",chord:[0,2,4],reach:diatonicReach,openSignature:false,modeFifthsOffset:1},
  {id:"mixolydian",label:"Mixolydian",zh:"混合利底亚调式",intervals:[0,2,4,5,7,9,10],letters:diatonicLetters,descending:null,mode:"major",chord:[0,2,4],reach:diatonicReach,openSignature:false,modeFifthsOffset:-1},
  {id:"locrian",label:"Locrian",zh:"洛克里亚调式",intervals:[0,1,3,5,6,8,10],letters:diatonicLetters,descending:null,mode:"major",chord:[0,2,4],reach:diatonicReach,openSignature:false,modeFifthsOffset:-5},
  {id:"majorPentatonic",label:"Major pentatonic",zh:"大调五声音阶",intervals:[0,2,4,7,9],letters:[0,1,2,4,5],descending:null,mode:"major",chord:[0,2,3],reach:diatonicReach,openSignature:true},
  {id:"minorPentatonic",label:"Minor pentatonic",zh:"小调五声音阶",intervals:[0,3,5,7,10],letters:[0,2,3,4,6],descending:null,mode:"minor",chord:[0,1,3],reach:diatonicReach,openSignature:true},
  {id:"majorSeventh",label:"Major seventh",zh:"大七和弦",intervals:[0,2,4,5,7,9,11],letters:diatonicLetters,descending:null,mode:"major",chord:[0,2,4,6],reach:diatonicReach,openSignature:false},
  {id:"minorSeventh",label:"Minor seventh",zh:"小七和弦",intervals:[0,2,3,5,7,8,10],letters:diatonicLetters,descending:null,mode:"minor",chord:[0,2,4,6],reach:diatonicReach,openSignature:false},
] as const;
export type ScaleType=typeof scaleTypes[number];
export type ScaleTypeId=ScaleType["id"];

/** The shape a scale is practised in — same notes, different path. */
export const scaleForms=[
  {id:"scale",label:"Scale",zh:"音阶"},
  {id:"arpeggio",label:"Arpeggio",zh:"琶音"},
  {id:"brokenArpeggio",label:"Broken arpeggio",zh:"交错琶音"},
  {id:"seconds",label:"Seconds",zh:"二度"},
  {id:"thirds",label:"Thirds",zh:"三度"},
  {id:"fourths",label:"Fourths",zh:"四度"},
  {id:"fifths",label:"Fifths",zh:"五度"},
  {id:"sixths",label:"Sixths",zh:"六度"},
  {id:"sevenths",label:"Sevenths",zh:"七度"},
  {id:"octaves",label:"Octaves",zh:"八度"},
  // The two seventh chords every exam and scale book adds to the arpeggios. Built from the key rather than the type:
  // the dominant seventh stands on the fifth (G B D F in C), the diminished seventh on the leading tone (B D F A♭).
  {id:"dominantSeventh",label:"Dominant 7th",zh:"属七和弦"},
  {id:"diminishedSeventh",label:"Diminished 7th",zh:"减七和弦"},
] as const;
export type ScaleFormId=typeof scaleForms[number]["id"];
/** The forms that pair each degree with one a fixed distance above it. */
const intervalForms=["seconds","thirds","fourths","fifths","sixths","sevenths"] as const;
type IntervalFormId=typeof intervalForms[number];
const isIntervalForm=(form:ScaleFormId):form is IntervalFormId=>(intervalForms as readonly string[]).includes(form);
/**
 * How the walk is played. 1 is straight through. 3 and 4 are "broken"
 * (sequenced): overlapping groups, each starting one note later than the
 * last, so C D E F, D E F G … on a scale and do mi sol do, mi sol do mi …
 * on an arpeggio. It applies to whatever the form walks, which is why one
 * setting covers every type, chromatic included. The interval forms are
 * already pairs, so grouping them would only blur the interval.
 */
export const scaleGroupings=[
  {size:1,label:"Straight",zh:"直接",title:"",zhTitle:""},
  {size:3,label:"Groups of 3",zh:"三音一组",title:"in 3s",zhTitle:"三音一组"},
  {size:4,label:"Groups of 4",zh:"四音一组",title:"in 4s",zhTitle:"四音一组"},
  // Turns, from violin and piano practice: each group steps up and turns back (1 2 3 2, 2 3 4 3 …) or leans on the
  // note below the next step (1 2 1 3, 2 3 2 4 …). On an arpeggio the same shape walks chord tones, so 1 2 3 2 is the
  // piano exam broken chord, do mi sol mi.
  {size:"turn",label:"Turn 1 2 3 2",zh:"回音 1 2 3 2",title:"in turns 1 2 3 2",zhTitle:"回音 1 2 3 2"},
  {size:"neighbor",label:"Turn 1 2 1 3",zh:"回音 1 2 1 3",title:"in turns 1 2 1 3",zhTitle:"回音 1 2 1 3"},
] as const;
/** The pattern a walk is played in. Kept under its old name (and saved field `groupSize`) so saved sets still load. */
export type ScaleGroupSize=typeof scaleGroupings[number]["size"];
/** Offsets each turn group takes from its starting note, one group per note of the walk. */
const TURN_SHAPES:Record<"turn"|"neighbor",readonly number[]>={turn:[0,1,2,1],neighbor:[0,1,0,2]};
/** Groups following one shape along a walk, stopping where the shape would run off its end. */
function shaped(seg:number[],shape:readonly number[]):number[]{
  const reach=Math.max(...shape),out:number[]=[];
  if(seg.length<=reach)return seg;
  for(let i=0;i+reach<seg.length;i++)out.push(...shape.map(offset=>seg[i+offset]));
  return out;
}
export const groupsApply=(form:ScaleFormId)=>form==="scale"||form==="arpeggio";
/** Overlapping runs of `size` along one direction of the walk. */
function windows(seg:number[],size:number):number[]{
  if(seg.length<=size)return seg;
  const out:number[]=[];
  for(let i=0;i+size<=seg.length;i++)out.push(...seg.slice(i,i+size));
  return out;
}

/** "hold" parks a whole note with a fermata on the tonic at the end. */
export type ScaleEnding="none"|"hold";

/**
 * A minor key is spelled from its own signature, not its parallel major's:
 * the tonic a semitone above C is C♯ minor (4 sharps), never D♭ minor
 * (8 flats, unwritable). Indexed by pitch class.
 */
const minorSpelling=[
  {label:"C",fifths:-3,step:0},{label:"C♯",fifths:4,step:0},{label:"D",fifths:-1,step:1},{label:"E♭",fifths:-6,step:2},
  {label:"E",fifths:1,step:2},{label:"F",fifths:-4,step:3},{label:"F♯",fifths:3,step:3},{label:"G",fifths:-2,step:4},
  {label:"G♯",fifths:5,step:4},{label:"A",fifths:0,step:5},{label:"B♭",fifths:-5,step:6},{label:"B",fifths:2,step:6},
] as const;
export type SpelledKey={pc:number;label:string;fifths:number;step:number};
/* A key signature adds its accidentals in a fixed order. */
const SIGNATURE_SHARPS=["F","C","G","D","A","E","B"];
const SIGNATURE_FLATS=["B","E","A","D","G","C","F"];
/**
 * The notes a key signature alters, as written names.
 *
 * Derived from the same `fifths` the MusicXML prints, so the overlay and
 * the engraving can never disagree about what the signature says. The
 * previous version inferred it from "every altered note that happens to
 * appear in the scale", which is only right by coincidence: a harmonic
 * minor's raised seventh is altered but is not in the signature, and a
 * signature note the exercise never reaches is in it but never appears.
 */
export function keySignatureNotes(fifths:number):string[]{
  if(fifths>0)return SIGNATURE_SHARPS.slice(0,Math.min(7,fifths)).map(n=>`${n}♯`);
  if(fifths<0)return SIGNATURE_FLATS.slice(0,Math.min(7,-fifths)).map(n=>`${n}♭`);
  return [];
}
export function keyForType(key:MajorKey,type:ScaleType):SpelledKey{
  if("modeFifthsOffset" in type){
    const direct=key.fifths+type.modeFifthsOffset;
    if(direct>=-7&&direct<=7)return {pc:key.pc,label:key.label,fifths:direct,step:key.step};
    // E-flat Locrian would need eight flats. Spell the same tonic as
    // D-sharp instead, shifting the signature around the circle by 12.
    const step=(key.step+6)%7;
    return {pc:key.pc,label:`${letters[step]}♯`,fifths:direct+12,step};
  }
  if(type.openSignature)return {pc:key.pc,label:key.label,fifths:0,step:key.step};
  // Chromatic, whole-tone, diminished and augmented scales are written
  // without a key signature — every accidental spelled out — so they take
  // the tonic's letter but none of its sharps or flats.
  if(type.mode==="major")return {pc:key.pc,label:key.label,fifths:key.fifths,step:key.step};
  const minor=minorSpelling[key.pc];
  return {pc:key.pc,label:minor.label,fifths:minor.fifths,step:minor.step};
}
/** How many degrees make one octave of this type — 7 diatonic, 12 chromatic. */
export const degreesPerOctave=(type:ScaleType)=>type.intervals.length;
export const typeById=(id:ScaleTypeId)=>scaleTypes.find(t=>t.id===id)!;

/**
 * Keep spelling separate from sounding pitch (C-flat in G-flat, and D♯
 * ascending vs E♭ descending in a chromatic scale).
 *
 * A degree indexes the type's own set, which may be six, seven, eight or
 * twelve notes long; the letter it lands on comes from the type's
 * `letters` map rather than from the degree number, and the octave from
 * that letter, so a twelve-degree chromatic octave still advances exactly
 * seven letters.
 */
function noteAt(key:SpelledKey,degree:number,type:ScaleType,descending=false):ScaleNote{
  const alt=descending?type.descending:null;
  const offsets=(alt?.intervals??type.intervals) as readonly number[];
  const letterSteps=(alt?.letters??type.letters) as readonly number[];
  const card=offsets.length;
  const index=((degree%card)+card)%card;
  const octaveShift=Math.floor(degree/card);
  const midi=60+key.pc+12*octaveShift+offsets[index];
  const spell=(letterIndex:number)=>{
    const stepIndex=((letterIndex%7)+7)%7;
    const octave=4+Math.floor(letterIndex/7);
    return {step:letters[stepIndex],alter:midi-(12*(octave+1)+naturals[stepIndex]),octave,midi};
  };
  const base=key.step+letterSteps[index]+7*octaveShift;
  const spelled=spell(base);
  // Only the types written without a key signature get respelled. A double
  // sharp is correct in a harmonic or melodic minor — F𝄪 IS the raised
  // seventh of G♯ minor, and spelling it G♮ would be wrong. But chromatic,
  // whole-tone, diminished and augmented scales have no signature to be
  // consistent with, so a double accidental there is a by-product of the
  // letter pattern meeting an altered tonic, not notation anyone wants.
  if(!type.openSignature)return spelled;
  // B𝄫 is plainly A, F𝄪 plainly G.
  if(spelled.alter<-1)return spell(base-1);
  if(spelled.alter>1)return spell(base+1);
  // And with no signature to answer to there is no reason to write E♯ for F
  // or C♭ for B: if stepping the letter the way the accidental points lands
  // on a natural, that is the name to use. G♭ stays G♭ — stepping down from
  // it reaches F, which is not natural at that pitch.
  if(spelled.alter===1&&spell(base+1).alter===0)return spell(base+1);
  if(spelled.alter===-1&&spell(base-1).alter===0)return spell(base-1);
  return spelled;
}

/**
 * The ascending half of a form, as scale degrees. "scale" walks every
 * degree; the others revisit degrees in a fixed shape — an arpeggio takes
 * only its type's chord tones, and the interval forms (seconds through
 * octaves) pair each degree with the one `reach` degrees above it.
 *
 * Both the chord tones and the reach come from the type, which is what
 * makes the same three lines produce broken thirds on a major scale
 * (reach 2 of 7) and the chromatic pattern C–E♭, C♯–E, D–F … (reach 3 of
 * 12) without a special case for either.
 */
function ascendingDegrees(form:ScaleFormId,low:number,high:number,ceiling:number,type:ScaleType):number[]{
  const out:number[]=[];
  const card=degreesPerOctave(type);
  if(form==="arpeggio"||form==="brokenArpeggio"){
    const chord=type.chord as readonly number[];
    for(let d=low;d<=high;d++){const i=((d%card)+card)%card;if(chord.includes(i))out.push(d)}
    if(out.at(-1)!==high&&((high%card)+card)%card===0)out.push(high);
    if(form==="brokenArpeggio"){
      const broken:number[]=[];
      // C G E B | G C B E, then the same path mirrored down.
      for(let i=0;i+3<out.length;i+=2)broken.push(out[i],out[i+2],out[i+1],out[i+3]);
      return broken.length?broken:out;
    }
    return out;
  }
  // The octave is one full turn of whatever set this type is, so it comes
  // from the cardinality rather than the reach table.
  if(form==="octaves"||isIntervalForm(form)){
    const reach=form==="octaves"?card:type.reach[form];
    // The range says where the pattern *starts*, not where its upper note
    // may land: "thirds, one octave" means a third on every degree of the
    // octave, the last of which reaches above it. Clamping the upper note
    // instead is what used to cut sixths down to four pairs and octaves
    // down to one. `ceiling` is Infinity for the octave-count ranges and a
    // real limit only for the instrument ranges, where a note above the
    // flute's top is unplayable rather than merely out of span. The last
    // starting degree is high-1, since starting on the closing tonic would
    // just restate the opening pair an octave up.
    for(let d=low;d<high&&d+reach<=ceiling;d++)out.push(d,d+reach);
    return out;
  }
  for(let d=low;d<=high;d++)out.push(d);
  return out;
}

/** Repeat supplies the final tonic, avoiding a doubled note at the join. */
export function scaleNotes(key:MajorKey,range:ScaleRange,typeId:ScaleTypeId="major",form:ScaleFormId="scale",ending:ScaleEnding="none",start:ScaleStart="tonic",span:ScaleSpan=DEFAULT_SCALE_SPAN,groups:ScaleGroupSize=1):ScaleNote[]{
  const type=typeById(typeId),spelled=keyForType(key,type);
  const card=degreesPerOctave(type);
  let low=0,high=range==="one"?card:card*2;
  // "One octave"/"Two octaves" bound the span the exercise walks; an
  // interval's upper note may reach past it, up to the flute's top D. The
  // instrument ranges cap it at their own top.
  let ceiling=Infinity;
  if(range==="one"||range==="two"){
    // Nov 26: the octave ranges still let an interval or a grouped arpeggio reach past the span, but never past
    // the flute's top D. Sevenths in B major over two octaves used to climb to A7 and octaves to B7.
    const top=(degree:number)=>Math.max(noteAt(spelled,degree,type).midi,noteAt(spelled,degree,type,true).midi);
    ceiling=high;
    while(top(ceiling+1)<=SCALE_HIGHEST_MIDI)ceiling++;
  }
  if(range==="standard"||range==="full"||range==="custom"){
    // A custom range is the same idea as the two built-in instrument
    // ranges — a pair of real pitches the exercise may not pass — so it
    // walks outward from the tonic the same way rather than counting
    // octaves. Reversed ends are read either way round.
    const min=range==="custom"?Math.min(span.low,span.high):range==="full"?59:60;
    const max=range==="custom"?Math.max(span.low,span.high):range==="full"?98:96;
    // Melodic minor comes down on lowered 6th and 7th degrees, so a degree is inside only if both spellings are:
    // C and D melodic minor used to walk down to B♭3 in "Low B to high D" (decision 32). The descending
    // spelling is never higher, so it sets the floor and the ascending one sets the ceiling.
    const lowest=(degree:number)=>Math.min(noteAt(spelled,degree,type).midi,noteAt(spelled,degree,type,true).midi);
    const highest=(degree:number)=>Math.max(noteAt(spelled,degree,type).midi,noteAt(spelled,degree,type,true).midi);
    while(lowest(low-1)>=min)low--;
    high=0;
    while(highest(high+1)<=max)high++;
    // The walk starts at the tonic and only ever moves outward, so the
    // tonic itself is assumed to sit inside the range. That holds for the
    // built-in ranges, which span the whole instrument, but a custom range
    // can begin above the tonic or end below it — trim any degree that
    // falls outside rather than letting the starting note escape.
    while(low<=high&&lowest(low)<min)low++;
    while(high>=low&&highest(high)>max)high--;
    ceiling=high;
    // No degree of the scale fits (C major over C♯4 to C♯4): an empty run, not a note built from an undefined
    // degree (it came out with a NaN pitch, decision 33). The engraver writes a measure rest for it.
    if(low>high)return [];
  }
  // `up` marks which interval set a note is spelled from — only melodic
  // minor differs between the two, but the flag has to travel per note
  // because one exercise contains both directions.
  const path:{degree:number;up:boolean}[]=[];
  if(form==="dominantSeventh"||form==="diminishedSeventh")return seventhNotes(spelled,form,range,ending,span);
  if(typeof groups==="string"&&groupsApply(form)){
    // Turns. A scale turns along each direction of its walk on its own; an arpeggio climbs from chord tones inside
    // the span (like the groups below) and comes down from where it reached, turning the other way.
    if(form==="arpeggio"){
      const chord=type.chord as readonly number[],shape=TURN_SHAPES[groups],reach=Math.max(...shape);
      const tones:number[]=[];
      for(let d=low;tones.length<200&&d<=Math.min(ceiling,high+card*2);d++)if(chord.includes(((d%card)+card)%card))tones.push(d);
      const starts=tones.filter(d=>d<high).length;
      const climb:number[]=[];
      for(let i=0;i<starts&&i+reach<tones.length;i++)climb.push(...shape.map(offset=>tones[i+offset]));
      const top=Math.max(...climb),fall=tones.filter(d=>d<=top).reverse();
      const descent:number[]=[];
      for(let i=0;i+reach<fall.length&&fall[i]>low;i++)descent.push(...shape.map(offset=>fall[i+offset]));
      climb.forEach(degree=>path.push({degree,up:true}));
      descent.forEach(degree=>path.push({degree,up:false}));
    }else{
      const walk=Array.from({length:high-low+1},(_,i)=>low+i);
      const opening=start==="tonic"?Math.max(low,0):low;
      const segments:[number[],boolean][]=opening>low
        ?[[walk.filter(d=>d>=opening),true],[[...walk].reverse(),false],[walk.filter(d=>d<=opening),true]]
        :[[walk,true],[[...walk].reverse(),false]];
      for(const [seg,up] of segments)shaped(seg,TURN_SHAPES[groups]).forEach(degree=>path.push({degree,up}));
    }
  }else if(typeof groups==="number"&&groups>1&&groupsApply(form)){
    // The same walks as below, cut into overlapping groups one direction
    // at a time. Each direction is grouped on its own so no group turns
    // around halfway; the note at each turn is the last of one group and
    // the first of the next, as in any sequenced scale.
    if(form==="arpeggio"){
      // An arpeggio has too few notes per octave to group inside the span
      // (one octave of C E G C is a single group of four), so like the
      // interval forms the range says where each group *starts*: do mi sol
      // do, mi sol do mi, sol do mi sol. Coming down is the exact mirror,
      // which keeps every group whole at the turn.
      const card=degreesPerOctave(type),chord=type.chord as readonly number[];
      const tones:number[]=[];
      for(let d=low;tones.length<200&&d<=Math.min(ceiling,high+card*2);d++)if(chord.includes(((d%card)+card)%card))tones.push(d);
      const climb:number[]=[];
      for(let i=0;i+groups<=tones.length&&tones[i]<high;i++)climb.push(...tones.slice(i,i+groups));
      climb.forEach(degree=>path.push({degree,up:true}));
      [...climb].reverse().forEach(degree=>path.push({degree,up:false}));
    }else{
      const walk=Array.from({length:high-low+1},(_,i)=>low+i);
      const opening=start==="tonic"?Math.max(low,0):low;
      const segments:[number[],boolean][]=opening>low
        ?[[walk.filter(d=>d>=opening),true],[[...walk].reverse(),false],[walk.filter(d=>d<=opening),true]]
        :[[walk,true],[[...walk].reverse(),false]];
      for(const [seg,up] of segments)windows(seg,groups).forEach(degree=>path.push({degree,up}));
    }
  }else if(form==="scale"&&start==="lowest"){
    // Straight up the span and back down, so the exercise opens on the
    // lowest note it will play rather than in the middle of its range.
    for(let i=low;i<=high;i++)path.push({degree:i,up:true});
    for(let i=high-1;i>=low;i--)path.push({degree:i,up:false});
  }else if(form==="scale"){
    // Tonic → top → bottom → tonic, the shape the full-range exercises
    // have always had; the other forms mirror around their own span.
    // Normally this opens on the tonic (degree 0). A custom range can
    // start above it, and then there is no tonic to open on — so it begins
    // at the lowest degree the range allows instead.
    // It can also end below the tonic (G♭ major over B3 to E4): then it opens on the top degree, or the last climb
    // back toward the tonic ran one note past the range (decision 33).
    const opening=Math.min(Math.max(low,0),high);
    for(let i=opening;i<=high;i++)path.push({degree:i,up:true});
    for(let i=high-1;i>=low;i--)path.push({degree:i,up:false});
    for(let i=low+1;i<opening;i++)path.push({degree:i,up:true});
  }else{
    const up=ascendingDegrees(form,low,high,ceiling,type);
    up.forEach(degree=>path.push({degree,up:true}));
    for(let i=up.length-2;i>=0;i--)path.push({degree:up[i],up:false});
  }
  // A walk that comes back to where it started ends on the tonic, and that
  // last tonic is always one too many: on a repeat the next pass opens with
  // it, and with "Hold the tonic" the held note below IS it. This used to
  // apply only to scales, so every arpeggio (and every interval form) had a
  // tonic sounding twice in a row at the end — straight OR held.
  if(path.length>1&&path.at(-1)?.degree===path[0].degree)path.pop();
  const notes=path.map(({degree,up})=>noteAt(spelled,degree,type,!up));
  // The held tonic is part of the note list, not an extra appended at
  // render time — the practice overlays (names, solfège, syllables) index
  // straight into this array, so anything the engraver draws has to exist
  // here or every label after it shifts by one.
  if(ending==="hold"){
    // A custom range is the hard boundary for the exercise. Its held ending
    // returns to the note the run actually started on, even when the saved
    // "starts on tonic" preference would otherwise select an out-of-range
    // tonic. Lowest-start exercises follow the same musical shape.
    const heldDegree=(range==="custom"||start==="lowest")?(path[0]?.degree??low):0;
    notes.push(noteAt(spelled,heldDegree,type));
  }
  return notes;
}

/**
 * A seventh chord of the key, up and back over the range. The dominant seventh stands on the fifth degree with a
 * major third and a minor seventh (G B D F in C major and in C minor alike: the leading tone is raised, as in harmonic
 * minor); the diminished seventh stands on the leading tone in stacked minor thirds (B D F A♭). Each tone is spelled
 * a third above the last, against the key's own signature, so accidentals come out as a theory book writes them.
 * The octave ranges start on the chord's root within the octave above the tonic, dropping an octave if two octaves
 * would pass the flute's top; the instrument ranges take every chord tone inside them, starting on the lowest root.
 */
function seventhNotes(key:SpelledKey,form:"dominantSeventh"|"diminishedSeventh",range:ScaleRange,ending:ScaleEnding,span:ScaleSpan):ScaleNote[]{
  const dominant=form==="dominantSeventh";
  const rootPc=(key.pc+(dominant?7:11))%12,rootLetter=(key.step+(dominant?4:6))%7;
  const intervals=dominant?[0,4,7,10]:[0,3,6,9];
  const spellTone=(midi:number,letter:number):ScaleNote=>{
    const step=letter%7,octave=Math.round((midi-naturals[step])/12)-1;
    return {step:letters[step],alter:midi-(12*(octave+1)+naturals[step]),octave,midi};
  };
  const tonesFrom=(rootMidi:number,top:number)=>{
    const out:ScaleNote[]=[];
    for(let o=0;;o++)for(let i=0;i<4;i++){const midi=rootMidi+12*o+intervals[i];if(midi>top)return out;out.push(spellTone(midi,rootLetter+2*i))}
  };
  let tones:ScaleNote[];
  if(range==="one"||range==="two"){
    let root=60+key.pc+((rootPc-key.pc+12)%12);
    const octaves=range==="one"?1:2;
    if(root+12*octaves>SCALE_HIGHEST_MIDI)root-=12;
    tones=tonesFrom(root,root+12*octaves);
  }else{
    const min=range==="custom"?Math.min(span.low,span.high):range==="full"?SCALE_LOWEST_MIDI:60;
    const max=range==="custom"?Math.max(span.low,span.high):range==="full"?SCALE_HIGHEST_MIDI:96;
    let root=rootPc;while(root<min)root+=12;
    tones=tonesFrom(root,max);
  }
  if(!tones.length)return [];
  // Up and back down, the top tone once; the closing root is left to the repeat or to the held ending.
  const notes=[...tones,...tones.slice(0,-1).reverse()];
  notes.pop();
  if(ending==="hold")notes.push(tones[0]);
  return notes;
}

/**
 * Notes are grouped into beat-sized chunks first (for beaming/tuplet
 * brackets), then two beat-chunks make one invisible measure — for the
 * default "even" rhythm a beat is 4 sixteenths, so this reproduces the
 * old fixed offset-by-8/beam-by-4 grouping exactly. A dotted or triplet
 * rhythm's beat-chunks are shaped differently (a long+short pair, or a
 * triplet) but the same two-chunks-per-measure rule still applies.
 */
function beatChunks(count:number,perQuarter:number,durations:{divisions:number}[]):number[][]{
  const chunks:number[][]=[];
  let current:number[]=[],total=0;
  for(let i=0;i<count;i++){
    current.push(i);
    total+=durations[i].divisions;
    if(total>=perQuarter){chunks.push(current);current=[];total=0;}
  }
  if(current.length)chunks.push(current);
  return chunks;
}

export function scaleMusicXML(key:MajorKey,range:ScaleRange,articulationSelection:ArticulationSelection=defaultArticulationSelection,rhythm:RhythmChoice="even",typeId:ScaleTypeId="major",form:ScaleFormId="scale",ending:ScaleEnding="none",start:ScaleStart="tonic",span:ScaleSpan=DEFAULT_SCALE_SPAN,groups:ScaleGroupSize=1):string{
  const type=typeById(typeId),spelled=keyForType(key,type);
  const notes=scaleNotes(key,range,typeId,form,ending,start,span,groups);
  const held=ending==="hold"?notes[notes.length-1]:null;
  const runLength=held?notes.length-1:notes.length;
  const durations=resolveRhythm(runLength,rhythm);
  const pattern=resolveArticulationPattern(articulationSelection,runLength);
  const mixedArticulation=isMixedArticulation(pattern);
  const perQuarter=divisionsPerQuarter(rhythm);
  const beats=beatChunks(runLength,perQuarter,durations);
  // The bar lines are invisible, so the engraver's "an accidental lasts until the bar line" is invisible too: melodic
  // minor's B♭ coming down, in a new hidden bar after the B♮ going up, printed no ♭ (the key signature covers it) and
  // read as B♮. So any note that changes a letter's alteration from the last time that letter sounded in the same
  // octave states its accidental outright, wherever the hidden bar lines fall. Scale Studio and the scale book share it.
  const accidentalNames:Record<number,string>={[-2]:"flat-flat",[-1]:"flat",0:"natural",1:"sharp",2:"double-sharp"};
  const lastAlter=new Map<string,number>();
  const statedAccidental=notes.map(n=>{const id=`${n.step}${n.octave}`,before=lastAlter.get(id);lastAlter.set(id,n.alter);return before!==undefined&&before!==n.alter?accidentalNames[n.alter]??"":""});
  const measures:string[]=[];
  // Invisible measures let the engraver wrap naturally on narrow tablets.
  for(let m=0;m*2<beats.length;m++){
    const measureBeats=beats.slice(m*2,m*2+2);
    const attributes=m===0?`<attributes><divisions>${perQuarter}</divisions><key><fifths>${spelled.fifths}</fifths><mode>${type.mode}</mode></key><time print-object="no"><beats>2</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes>`:"";
    const written=measureBeats.map(beat=>{
      // Every note in a beat shares the main beam, a dotted pair (eighth and sixteenth) included: it used to be beamed
      // only when all its notes had one type, so dotted rhythms came out as flagged single notes (Nov 17).
      const sixteenth=(i:number)=>i>=0&&i<beat.length&&durations[beat[i]].type==="16th";
      return beat.map((noteIndex,posInBeat)=>{
        const n=notes[noteIndex],d=durations[noteIndex];
        const beam=beat.length>1?(posInBeat===0?"begin":posInBeat===beat.length-1?"end":"continue"):"";
        const {mode,positionInGroup,groupSize}=resolveArticulation(pattern,noteIndex);
        const notations:string[]=[];
        if(mode==="slur"&&positionInGroup===0)notations.push('<slur type="start" number="1"/>');
        if(mode==="slur"&&positionInGroup===groupSize-1)notations.push('<slur type="stop" number="1"/>');
        if(d.tuplet)notations.push(`<tuplet type="${d.tuplet}" number="1"/>`);
        if(marksStaccato(mode,mixedArticulation)||mode==="tenuto")notations.push(`<articulations>${mode==="tenuto"?"<tenuto/>":"<staccato/>"}</articulations>`);
        // Only notes actually grouped into a triplet get time-modification —
        // resolveRhythm renders any non-multiple-of-3 tail as plain 16ths
        // (type "16th"), not fractional triplet-eighths, so type is the
        // correct signal here rather than the rhythm choice alone.
        const timeMod=rhythm==="triplet"&&d.type==="eighth"?"<time-modification><actual-notes>3</actual-notes><normal-notes>2</normal-notes></time-modification>":"";
        // Beam level count matches the note's own subdivision (an eighth
        // has one beam; a 16th needs a second, secondary beam on top of
        // it) — emitting a bogus level-2 beam on an eighth note (as an
        // earlier version of this did, copying the old fixed 16th-only
        // code) is what made VexFlow throw "Invalid note initialization
        // object" on triplet/dotted rhythms.
        // The second beam joins only neighbouring sixteenths; a sixteenth beside an eighth gets a short hook pointing
        // at it (the dotted pair's sixteenth hooks back, the snap's hooks forward). Eighths never get a level 2.
        let second="";
        if(beam&&d.type==="16th"){
          const before=sixteenth(posInBeat-1),after=sixteenth(posInBeat+1);
          second=before&&after?"continue":before?"end":after?"begin":posInBeat===0?"forward hook":"backward hook";
        }
        const beamXml=beam?`<beam number="1">${beam}</beam>${second?`<beam number="2">${second}</beam>`:""}`:"";
        return `<note><pitch><step>${n.step}</step><alter>${n.alter}</alter><octave>${n.octave}</octave></pitch><duration>${d.divisions}</duration>${"<dot/>".repeat(d.dots)}<type>${d.type}</type>${statedAccidental[noteIndex]?`<accidental>${statedAccidental[noteIndex]}</accidental>`:""}${timeMod}${beamXml}${notations.length?`<notations>${notations.join("")}</notations>`:""}</note>`;
      }).join("");
    }).join("");
    const end=m*2+2>=beats.length&&!held;
    measures.push(`<measure number="${measures.length+1}" implicit="yes">${attributes}${written}<barline location="right"><bar-style>${end?"light-heavy":"none"}</bar-style>${end?'<repeat direction="backward"/>':""}</barline></measure>`);
  }
  if(held){
    // Its own 4/4 measure so the whole note is a genuine whole note; the
    // time signature is print-object="no" like the 2/4 above it, so the
    // change never appears on the page.
    measures.push(`<measure number="${measures.length+1}" implicit="yes"><attributes><time print-object="no"><beats>4</beats><beat-type>4</beat-type></time></attributes><note><pitch><step>${held.step}</step><alter>${held.alter}</alter><octave>${held.octave}</octave></pitch><duration>${perQuarter*4}</duration><type>whole</type><notations><fermata type="upright"/></notations></note><barline location="right"><bar-style>light-heavy</bar-style></barline></measure>`);
  }
  return `<?xml version="1.0" encoding="utf-8"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Flute</part-name></score-part></part-list><part id="P1">${measures.join("")}</part></score-partwise>`;
}

/**
 * A single score keeps the reader's playback, overlays and markup available.
 * `articulations` (and `rhythm`, when it is a list) cycle by key index (key 3 gets articulations[2 %
 * length]) rather than one pattern for the whole book — lets a teacher
 * assign a rotation like "all staccato, all tongued, slur 2 tongue 2" across
 * consecutive keys instead of repeating the same articulation everywhere.
 */
export type ScaleBlock={key:MajorKey;type:ScaleTypeId;form:ScaleFormId;label:string};
export function scaleBookMusicXML(blocks:readonly ScaleBlock[],range:ScaleRange,newLines=false,articulations:ArticulationSelection[]=[defaultArticulationSelection],rhythm:RhythmChoice|readonly RhythmChoice[]="even",ending:ScaleEnding="none",start:ScaleStart="tonic",span:ScaleSpan=DEFAULT_SCALE_SPAN,groups:ScaleGroupSize=1):string{
  let number=0;
  const measures=blocks.map((block,keyIndex)=>{
    const key=block.key;
    const articulationSelection=articulations[keyIndex%articulations.length]??defaultArticulationSelection;
    // Rhythms rotate across the book the same way: block i takes rhythms[i % length].
    const blockRhythm=typeof rhythm==="string"?rhythm:rhythm[keyIndex%rhythm.length]??"even";
    const part=scaleMusicXML(key,range,articulationSelection,blockRhythm,block.type,block.form,ending,start,span,groups).match(/<part id="P1">([\s\S]*)<\/part>/)![1];
    const first=number===0;
    return part.replace(/<measure number="\d+" implicit="yes">/g,()=>`<measure number="${++number}" implicit="yes">`)
      .replace(/<clef>.*?<\/clef>/,first?"<clef><sign>G</sign><line>2</line></clef>":"")
      .replace(/(<measure[^>]*>)/,`$1${newLines?'<print new-system="yes"/>':""}<direction placement="above"><direction-type><words font-weight="bold">${block.label}</words></direction-type></direction>`);
  }).join("");
  return `<?xml version="1.0" encoding="utf-8"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Flute</part-name></score-part></part-list><part id="P1">${measures}</part></score-partwise>`;
}
