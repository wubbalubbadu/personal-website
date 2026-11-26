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

export type MelodyEntry={id:string;title:string;composer:string;source?:string;year?:number;/** What it works on (Melodies, Soft playing, later Tonguing, Intervals...): the Daily exercises page filters by these. */tags?:string[];scorePath:string;keys:MelodyKey[];defaultTempo?:number};
/** `group`: Up or Down, so a key that comes twice (an octave apart) is told apart in the Keys picker. */
export type MelodySection={id:string;label:string;short?:string;group?:string};

const MEASURE=/<measure\b[^>]*>[\s\S]*?<\/measure>/g;

export function melodyBookXml(written:string,keys:MelodyKey[]):{xml:string;sections:MelodySection[]}{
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
    const measures=moved.match(MEASURE)??[];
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
