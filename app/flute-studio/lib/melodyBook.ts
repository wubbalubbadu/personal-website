/**
 * One melody through its keys, as one score the key-exercise reader can show (the Reichert layout, Nov 23).
 *
 * A melody is stored once, as written (`public/melodies/<id>.musicxml`), with the keys it is shown in
 * (`content/melodies.json`, chosen by `melodyKeys`). Here each key is the written melody moved by `transposeXml`,
 * and the copies are joined end to end. Every copy's bars carry the key as their `id`, start with a "B♭ major"
 * word (what the tonic drone and the Keys picker read) and end on a double bar, so `filterKeySections` can show
 * any set of keys. Browser only: `transposeXml` uses DOMParser.
 */
import {keyName,planFor,readKey,transposeXml,transposedKey} from "./transpose";
import {keyOrder,type MelodyKey} from "./melodyKeys";

export type MelodyEntry={id:string;title:string;composer:string;/** Set when the exercise belongs to a Library book (Moyse's De la sonorité, Dec 4): it leaves Melody lab's list, opens here from the book, and its back link returns to the book. */bookId?:string;source?:string;year?:number;/** What it works on (Melodies, Soft playing, later Tonguing, Intervals...): the Daily exercises page filters by these. */tags?:string[];scorePath:string;/** A longer solo whose exercise is only its last phrase: the bar that phrase starts on. The written key shows the whole solo, every other key only the phrase (Dvořák, Nov 30). */phraseFrom?:number;keys:MelodyKey[];defaultTempo?:number;/** Written from the Range instead of moved through keys: "wedge" is Moyse's wedge (lib/wedgeExercise.ts). The score file then only lends its header. */generator?:"wedge"};
/** `group`: Up or Down, so a key that comes twice (an octave apart) is told apart in the Keys picker. */
export type MelodySection={id:string;label:string;short?:string;group?:string};

const MEASURE=/<measure\b[^>]*>[\s\S]*?<\/measure>/g;

/**
 * The bars of a score from bar `from` (1 is the first). The clef, key, meter and divisions are only written in the
 * first bar, so they move to the new first one.
 */
export function phraseBars(measures:string[],from=1):string[]{
  if(from<=1||from>measures.length)return measures;
  const attributes=measures[0].match(/<attributes\b[^>]*>[\s\S]*?<\/attributes>/)?.[0]??"";
  const [first,...rest]=measures.slice(from-1);
  return [first.replace(/^(<measure\b[^>]*>)/,(open:string)=>open+attributes),...rest];
}

/** The written melody with only the bars that move through the keys: its notes decide which keys fit the Range. */
export function phraseXml(written:string,from=1):string{
  const bars=written.match(MEASURE)??[];
  if(from<=1||from>bars.length)return written;
  const start=written.search(/<measure\b/),end=written.lastIndexOf("</measure>")+"</measure>".length;
  return written.slice(0,start)+phraseBars(bars,from).join("\n")+written.slice(end);
}

export function melodyBookXml(written:string,keys:MelodyKey[],phraseFrom=1):{xml:string;sections:MelodySection[]}{
  const from=readKey(written),sections:MelodySection[]=[],bars:string[]=[];
  let head="";
  // Up from the written key, then down from it (melodyKeys), whatever order the list was saved in.
  const ordered=[...keys].sort(keyOrder);
  for(const key of ordered){
    const moved=transposeXml(written,planFor(from,key)).xml;
    // keyName gives "B♭ major / g minor"; the written mode comes first.
    const label=keyName(transposedKey(from,key)).split(" / ")[0],id=`k${key.semitones}`;
    sections.push({id,label,short:label.replace(/ (major|minor)$/,""),group:key.semitones<0?"Down":"Up"});
    if(!head)head=moved.slice(0,moved.search(/<measure\b/));
    const all=moved.match(MEASURE)??[];
    // The written key opens with the whole solo; the others are only its phrase.
    const measures=key.semitones===0?all:phraseBars(all,phraseFrom);
    measures.forEach((measure,index)=>{
      let bar=measure.replace(/<barline\b[\s\S]*?<\/barline>/g,"").replace(/^<measure\b([^>]*)>/,(_,attrs:string)=>`<measure${attrs.replace(/\s+id="[^"]*"/,"")} id="${id}">`);
      if(index===0){
        const words=`<direction placement="above"><direction-type><words>${label}</words></direction-type></direction>`;
        bar=/<\/attributes>/.test(bar)?bar.replace(/<\/attributes>/,`</attributes>${words}`):bar.replace(/^(<measure\b[^>]*>)/,`$1${words}`);
      }
      if(index===measures.length-1)bar=bar.replace(/<\/measure>$/,`<barline location="right"><bar-style>${key===ordered.at(-1)?"light-heavy":"light-light"}</bar-style></barline></measure>`);
      bars.push(bar);
    });
  }
  let number=0;
  const body=bars.map(bar=>bar.replace(/\bnumber="[^"]*"/,`number="${++number}"`)).join("\n");
  // The serializer may add a namespace or self-close tags; the head is taken from the first copy as it came out.
  return {xml:`${head}${body}\n</part>\n</score-partwise>\n`,sections};
}

/** A different melody at random (or the only one there is). */
export function shuffleMelody<T extends {id:string}>(list:readonly T[],currentId?:string,random=Math.random):T|undefined{
  const others=list.filter(item=>item.id!==currentId),pool=others.length?others:list;
  return pool[Math.floor(random()*pool.length)];
}
