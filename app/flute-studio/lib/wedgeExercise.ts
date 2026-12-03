/**
 * Moyse's wedge (De la sonorité, Dec 3): slurred eighths that keep coming back to one home note while the other note
 * moves out by half steps, up to the top of the range, then down to the bottom, then the home note held for a whole
 * note. Written from the reader's Range instead of a fixed file, so it can run low C to high C as printed, further, or
 * stop lower for a student who has no high C yet. It moves through the keys by its home note (C, D♭, D ... B, from C5
 * up), each home note one section of the book, reaching the same top and bottom every time.
 *
 * Unbarred like the printed page and Scale Studio: hidden 2/4 bars (one beamed group of four each) with no bar lines,
 * a double bar after each home note and a final one at the end. Sharps on the way up (the first step is written as a
 * second above, D♭ over C), flats on the way down; an accidental only where the same letter and octave last sounded
 * different within that home note's line. Stems follow the note farthest from the middle line (lib/transpose.ts restem).
 */
import type {MelodySection} from "./melodyBook";

const LETTERS="CDEFGAB";
const NATURAL=[0,2,4,5,7,9,11];
const SHARPS:[number,number][]=[[0,0],[0,1],[1,0],[1,1],[2,0],[3,0],[3,1],[4,0],[4,1],[5,0],[5,1],[6,0]];
const FLATS:[number,number][]=[[0,0],[1,-1],[1,0],[2,-1],[2,0],[3,0],[4,-1],[4,0],[5,-1],[5,0],[6,-1],[6,0]];
/** Home notes as a flutist names them: C, D♭, D, E♭, E, F, F♯, G, A♭, A, B♭, B. */
const HOME_NAMES:[number,number][]=[[0,0],[1,-1],[1,0],[2,-1],[2,0],[3,0],[3,1],[4,0],[5,-1],[5,0],[6,-1],[6,0]];
const LOWEST_HOME=72,HOMES=12;

type Spelled={letter:number;alter:number;octave:number};
const atPitch=(midi:number,[letter,alter]:[number,number]):Spelled=>({letter,alter,octave:Math.floor((midi-NATURAL[letter]-alter)/12)-1});
const staffStep=(n:Spelled)=>n.octave*7+n.letter-34; // 0 is B4, the middle line
const noteName=(n:Spelled)=>LETTERS[n.letter]+(n.alter>0?"♯":n.alter<0?"♭":"");
/** The second above the home note, written on the next letter (D♭ over C, E♭ over D, F over E). Not used where it
 *  would need a double flat (over D♭ the step is D, not E𝄫). */
function stepAbove(home:Spelled):Spelled{
  const letter=(home.letter+1)%7,octave=home.octave+(letter===0?1:0);
  const target=(home.octave+1)*12+NATURAL[home.letter]+home.alter+1;
  return {letter,octave,alter:target-((octave+1)*12+NATURAL[letter])};
}

/** One home note's line: [home, other] pairs up to `high`, then down to `low`, as MIDI numbers. */
export function wedgeNotes(home:number,low:number,high:number):number[]{
  const notes:number[]=[];
  for(let m=home+1;m<=Math.max(high,home);m++)notes.push(home,m);
  for(let m=home-1;m>=Math.min(low,home);m--)notes.push(home,m);
  return notes;
}

function lineBars(homeMidi:number,low:number,high:number,id:string,label:string,first:boolean,last:boolean):string[]{
  const home=atPitch(homeMidi,HOME_NAMES[homeMidi%12]);
  const notes=wedgeNotes(homeMidi,low,high).map((m,i)=>m===homeMidi?home:i===1&&m===homeMidi+1&&Math.abs(stepAbove(home).alter)<2?stepAbove(home):atPitch(m,(m>homeMidi?SHARPS:FLATS)[m%12]));
  // What each letter and octave last sounded as in this line, so a reader never has to guess (the bars are hidden).
  const sounded=new Map<string,number>();
  const write=(n:Spelled,duration:number,type:string,stem:string,extra:string,notations:string)=>{
    const key=`${n.letter}${n.octave}`,before=sounded.get(key);sounded.set(key,n.alter);
    const accidental=before===undefined?(n.alter>0?"sharp":n.alter<0?"flat":""):n.alter===before?"":n.alter>0?"sharp":n.alter<0?"flat":"natural";
    return `<note><pitch><step>${LETTERS[n.letter]}</step>${n.alter?`<alter>${n.alter}</alter>`:""}<octave>${n.octave}</octave></pitch><duration>${duration}</duration><voice>1</voice><type>${type}</type>${accidental?`<accidental>${accidental}</accidental>`:""}<stem>${stem}</stem>${extra}${notations?`<notations>${notations}</notations>`:""}</note>`;
  };
  const bars:string[]=[];
  for(let start=0;start<notes.length;start+=4){
    const group=notes.slice(start,start+4);
    const far=group.reduce((a,b)=>Math.abs(staffStep(b))>Math.abs(staffStep(a))?b:a);
    const stem=staffStep(far)>=0?"down":"up";
    // Hidden meters: 2/4 for a group of four (set again after the held note), 1/4 for a last group of two.
    const time=`<time print-object="no"><beats>${group.length/2}</beats><beat-type>4</beat-type></time>`;
    const attributes=start===0&&first?`<attributes><divisions>2</divisions><key><fifths>0</fifths><mode>major</mode></key>${time}<clef><sign>G</sign><line>2</line></clef></attributes>`:start===0||group.length!==4?`<attributes>${time}</attributes>`:"";
    const words=start===0?`<direction placement="above"><direction-type><words>${label}</words></direction-type></direction>`:"";
    const body=group.map((n,k)=>write(n,1,"eighth",stem,group.length>1?`<beam number="1">${k===0?"begin":k===group.length-1?"end":"continue"}</beam>`:"",start===0&&k===0?'<slur type="start" number="1"/>':"")).join("");
    bars.push(`<measure number="0" id="${id}" implicit="yes">${attributes}${words}${body}<barline location="right"><bar-style>none</bar-style></barline></measure>`);
  }
  const held=write(home,8,"whole",staffStep(home)>=0?"down":"up","",'<slur type="stop" number="1"/>');
  bars.push(`<measure number="0" id="${id}" implicit="yes"><attributes><time print-object="no"><beats>4</beats><beat-type>4</beat-type></time></attributes>${held}<barline location="right"><bar-style>${last?"light-heavy":"light-light"}</bar-style></barline></measure>`);
  return bars;
}

/**
 * The whole book: `template`'s header (everything before its first bar) and one line per home note, from C5 up, each
 * reaching `high` and `low` (MIDI). Sections are labelled "On D♭" and grouped Up, for the Keys picker.
 */
export function wedgeBook(template:string,low:number,high:number):{xml:string;sections:MelodySection[]}{
  const head=template.slice(0,template.search(/<measure\b/));
  const sections:MelodySection[]=[],bars:string[]=[];
  for(let n=0;n<HOMES;n++){
    const homeMidi=LOWEST_HOME+n,id=`k${n}`,name=noteName(atPitch(homeMidi,HOME_NAMES[homeMidi%12]));
    const label=`On ${name}`;
    sections.push({id,label,short:name,group:"Up"});
    bars.push(...lineBars(homeMidi,low,high,id,label,n===0,n===HOMES-1));
  }
  let number=0;
  const body=bars.map(bar=>bar.replace('number="0"',`number="${++number}"`)).join("\n");
  return {xml:`${head}${body}\n</part>\n</score-partwise>\n`,sections};
}
