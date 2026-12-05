"use client";
import {useEffect,useMemo,useState} from "react";
import {useSearchParams} from "next/navigation";
import melodyList from "../../../../content/melodies.json";
import DetailHeader from "../../components/DetailHeader";
import KeyExerciseViewer from "../../components/KeyExerciseViewer";
import {ExerciseBook} from "../../components/ExerciseBook";
import {recordOpened} from "../../lib/bookProgress";
import {melodyBookXml,phraseXml,type MelodyEntry} from "../../lib/melodyBook";
import {melodyKeys,type MelodySpan} from "../../lib/melodyKeys";
import {wedgeBook} from "../../lib/wedgeExercise";
import {SortMenu} from "../../components/SortMenu";
import {bookPath,musicBooks,musicLibrary} from "../../../../content/music-library";
import {sortMusic,useSortBy} from "../../lib/sortMusic";
import {planFor,readKey,transposeXml} from "../../lib/transpose";
import {NoteSpanPicker} from "../../components/NoteSpanPicker";
import {savedSpan} from "../../lib/noteSpan";
import {useLanguage} from "../../i18n/LanguageContext";
import {tagTone} from "../../lib/tagTone";
import {STATUSES,STATUS_LABELS,STATUS_TONES,useStatuses,type MusicStatus} from "../../lib/musicStatus";
import "../exercises.css";
import "../../music/books/book.css";
import "../../music/library.css";
import "../../music-row.css";

/**
 * Daily exercises (Nov 23): short exercises, each shown through the keys like a Reichert exercise. Melodies by real
 * composers came first; technical ones (tonguing, intervals, breathing) will join, so the page filters by tag with the
 * Library's tag chips. The list is an Exercise book with no done ticks and each row's tags. (Shuffle was tried and taken out for now, Nov 23; `shuffleMelody` in lib/melodyBook.ts is kept for it.)
 * Entries are added with the local uploader (tools/melody-uploader.mjs), which writes content/melodies.json.
 */
// Dec 4: renamed Melody lab. Exercises that belong to a book (Moyse's Wedge and Fullness of tone) left the list for
// their Library book; they still open here by id, from the book.
const everyMelody=melodyList as MelodyEntry[];
const melodies=everyMelody.filter(m=>!m.bookId);
const home="/flute-studio/exercises/daily";
const bookId="melodies";
const href=(id:string)=>`${home}?melody=${id}`;
/** Each exercise is its own entry on your lists (Dec 2): the same id the reader's list button uses. */
const melodyListId=(id:string)=>`melody:${id}`;
const ORDINAL_ZH:Record<string,string>={first:"一",second:"二",third:"三",fourth:"四",fifth:"五"};
/** Composer · movement. In Chinese the tempo word stays as printed and "second movement" reads 第二乐章. */
const detailOf=(m:MelodyEntry,zh=false)=>[m.composer,zh?m.source?.replace(/,\s*(first|second|third|fourth|fifth) movement$/i,(_,n:string)=>`，第${ORDINAL_ZH[n.toLowerCase()]}乐章`):m.source].filter(Boolean).join(" · ");
const TAG_ZH:Record<string,string>={"Melodies":"旋律","Soft playing":"弱奏","Tonguing":"吐音","Breathing":"呼吸","Intervals":"音程","Technique":"技巧","Warm-up":"热身"};
/** Every tag in use, in the order they first appear. */
const allTags=[...new Set(melodies.flatMap(m=>m.tags??[]))];

/**
 * The Range choices from Scale Studio that make sense for a melody (one or two octaves don't: a melody has its own
 * span). Chosen once for every melody, kept in this browser.
 */
const RANGES=[
  {id:"standard",en:"Low C to high C",zh:"低音 C 至高音 C",span:{low:60,high:96}},
  {id:"full",en:"Low B to high D",zh:"低音 B 至高音 D",span:{low:59,high:98}},
  {id:"custom",en:"Custom",zh:"自定义"},
] as const;
type RangeId=typeof RANGES[number]["id"];
const RANGE_KEY="cookie:daily-exercises:range";
type SavedRange={id:RangeId;custom:MelodySpan};
const DEFAULT_RANGE:SavedRange={id:"standard",custom:{low:60,high:96}};
function readRange():SavedRange{
  try{const saved=JSON.parse(localStorage.getItem(RANGE_KEY)??"null");const custom=savedSpan(saved?.custom);if(custom&&RANGES.some(r=>r.id===saved.id))return {id:saved.id,custom}}catch{/* Storage can be unavailable. */}
  return DEFAULT_RANGE;
}

function MelodyReader({melody,zh}:{melody:MelodyEntry;zh:boolean}){
  // A book's exercise counts as opened in its Library book (its number there), not in Melody lab's list.
  const opened=melody.bookId?{book:melody.bookId,number:musicLibrary.find(item=>item.viewerPath?.endsWith(`melody=${melody.id}`))?.book?.number??0}:{book:bookId,number:melodies.indexOf(melody)+1};
  useEffect(()=>{if(opened.number>0)recordOpened(opened.book,opened.number)},[opened.book,opened.number]);
  const [range,setRangeState]=useState<SavedRange>(DEFAULT_RANGE);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(()=>{setRangeState(readRange())},[]);
  const setRange=(next:SavedRange)=>{setRangeState(next);try{localStorage.setItem(RANGE_KEY,JSON.stringify(next))}catch{/* Keep it for this visit. */}};
  const span:MelodySpan=range.id==="custom"?{low:Math.min(range.custom.low,range.custom.high),high:Math.max(range.custom.low,range.custom.high)}:(range.id==="full"?RANGES[1].span:RANGES[0].span);
  const [file,setFile]=useState<string|null>(null);
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const abort=new AbortController();
    fetch(melody.scorePath,{signal:abort.signal}).then(r=>{if(!r.ok)throw new Error("Score unavailable");return r.text()}).then(setFile).catch(error=>{if(error.name!=="AbortError")setFailed(true)});
    return()=>abort.abort();
  },[melody]);
  const written=file;
  // The written melody, moved into each key the range allows (up, then down) and joined into one score, handed to the
  // reader as text so it engraves once (a URL made it engrave the whole book twice: slow, Nov 23).
  const book=useMemo(()=>{
    if(!written)return null;
    // Moyse's wedge is written from the Range (it reaches the top and bottom notes you allow) and moves by its home
    // note instead of being transposed: lib/wedgeExercise.ts.
    if(melody.generator==="wedge")return wedgeBook(written,span.low,span.high);
    const reach=transposeXml(phraseXml(written,melody.phraseFrom),planFor(readKey(written),{semitones:0,octave:0}));
    if(reach.low===null||reach.high===null)return null;
    const keys=melodyKeys(reach.low,reach.high,span).filter(k=>k.fits);
    const built=melodyBookXml(written,keys.length?keys:[{semitones:0,octave:0}],melody.phraseFrom);
    return built;
  // span is rebuilt each render; its two numbers are what matter.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[written,melody.phraseFrom,melody.generator,span.low,span.high]);
  if(failed)return <main style={{padding:"120px 24px",textAlign:"center"}}><h1>{zh?"乐谱不可用":"Score unavailable"}</h1></main>;
  if(!book)return null;
  // No stepper between melodies (Nov 23): each one is opened from the list.
  const stepper=null;
  // Scale Studio's Range, in the same chips and note pickers: it sets how far up and down the keys go.
  // Inside .scale-panel so Scale Studio's chip grid applies (without it the chips sat touching, Nov 23).
  const rangePicker=<div className="scale-panel daily-range">
    <p className="scale-book__field-label">{zh?"音域":"Range"}</p>
    <div className="scale-book__options scale-book__options--wide" role="group" aria-label={zh?"音域":"Range"}>{RANGES.map(r=><button type="button" key={r.id} className={range.id===r.id?"scale-book__chip selected":"scale-book__chip"} aria-pressed={range.id===r.id} onClick={()=>setRange({...range,id:r.id})}>{zh?r.zh:r.en}</button>)}</div>
    {range.id==="custom"&&<NoteSpanPicker span={range.custom} onChange={update=>setRange({...range,custom:update(range.custom)})} zh={zh}/>}
  </div>;
  return <KeyExerciseViewer key={melody.id} unmetered={melody.generator==="wedge"} singleTempo pinnedTempo={false} startOnNewLine stepper={stepper} sections={book.sections} xml={book.xml} customizeExtra={rangePicker}
    config={{id:`melody:${melody.id}`,title:melody.title,composer:melody.composer,asset:book.xml,defaultTempo:melody.defaultTempo??66,
      backHref:melody.bookId?bookPath(melody.bookId):home,backLabel:melody.bookId?(musicBooks.find(b=>b.id===melody.bookId)?.title??""):zh?"旋律练习":"Melody lab",noCourtesyKeys:true,balanceRows:true,stretchLastLine:true,backName:melody.composer.split(" ").pop()}}/>;
}

export default function DailyExercises(){
  const params=useSearchParams(),{lang}=useLanguage(),zh=lang==="zh";
  // One tag at a time, like the Library: tap the chosen chip again to clear it (no All chip).
  // One chip at a time across tags and your three lists, like the Library: "tag:Melodies" or "status:want".
  const [filter,setFilter]=useState<string|null>(null);
  const statuses=useStatuses();
  // A to Z by title unless you pick Composer or Year (Dec 3); the list used to be in the order exercises were added.
  const [sortBy,setSortBy]=useSortBy("cookie:daily-exercises:sort");
  // The engraver loads while you choose, so opening an exercise doesn't wait for it (iPad has no hover to warm it on).
  useEffect(()=>{void import("opensheetmusicdisplay")},[]);
  const melody=everyMelody.find(m=>m.id===params.get("melody"));
  if(melody)return <MelodyReader key={melody.id} melody={melody} zh={zh}/>;
  const shown=!filter?melodies:filter.startsWith("status:")?melodies.filter(m=>statuses[melodyListId(m.id)]===filter.slice(7)):melodies.filter(m=>m.tags?.includes(filter.slice(4)));
  const chip=(value:string,label:string,status?:MusicStatus)=>{const on=filter===value;return <button type="button" key={value} className={`${on?"active":""}${status?" is-mine":""}`} aria-pressed={on} data-tone={status?undefined:tagTone(value.slice(4))} onClick={()=>setFilter(on?null:value)}>{status&&<i className="status-dot" data-tone={STATUS_TONES[status]} aria-hidden="true"/>}{label}</button>};
  return <main className="exercise-hub"><div className="exercise-hub__content">
    <DetailHeader backHref="/flute-studio/exercises" backLabel={zh?"练习":"Exercises"} title={zh?"旋律练习":"Melody lab"}/>
    {/* No list button for the whole book (Dec 2): each exercise has its own, on its row. */}
    {allTags.length>0&&<div className="library-content daily-tags"><div className="category-tabs library-chips" aria-label={zh?"按标签筛选":"Filter by tag"}><span className="library-chips__row">
      {allTags.map(value=>chip(`tag:${value}`,zh?TAG_ZH[value]??value:value))}
      {/* Your three lists on the same line as the tags, as in the Library. */}
      {STATUSES.map(value=>chip(`status:${value}`,STATUS_LABELS[value][zh?"zh":"en"],value))}
    </span></div><SortMenu value={sortBy} onChange={setSortBy} zh={zh}/></div>}
    <ExerciseBook bookId={bookId} doneTicks={false} lastOpened={false} label={zh?"练习目录":"Exercises"} zh={zh} items={sortMusic(shown,sortBy).map(m=>({number:melodies.indexOf(m)+1,href:href(m.id),title:m.title,detail:detailOf(m,zh),tags:(m.tags??[]).map(t=>({label:zh?TAG_ZH[t]??t:t,tone:tagTone(t)})),statusId:melodyListId(m.id)}))}/>
  </div></main>;
}
