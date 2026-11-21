"use client";
import {usePrivateMusic} from "../../lib/privateMusic";

import Link from "next/link";
import {useEffect,useState} from "react";
import {useParams} from "next/navigation";
import {musicLibrary as publicMusic,musicBooks,bookPieces,bookPath,composerInfo,composerName,pieceTitle,pieceAbout} from "../../../../content/music-library";
import {ScoreViewer,type ScoreViewerConfig} from "../../components/ScoreViewer";
import {PracticeIcon} from "../../components/PracticeIcon";
import KeyExerciseViewer from "../../components/KeyExerciseViewer";
import FixedScoreViewer from "../../components/FixedScoreViewer";
import {ExcerptTempoMark,useExcerptTempoMark} from "../../components/ExcerptTempoMark";
import {usePracticeAudio} from "../../PracticeAudio";
import {recordOpened} from "../../lib/bookProgress";
import {useLanguage} from "../../i18n/LanguageContext";
import "../books/book.css";

export default function UploadedMusicPage(){
  const privateMusic=usePrivateMusic();
  const musicLibrary=[...publicMusic,...privateMusic.items];
  const params=useParams<{id:string}>();
  const {lang}=useLanguage(),zh=lang==="zh";
  // Which excerpt passage is open as XML (null: the printed page). Each passage can carry its own MusicXML.
  const [interactive,setInteractive]=useState<string|null>(null);
  // An excerpt's tempo and tally: the same pair (and tally) as the printed-page view.
  const [showTempo,setShowTempo]=useExcerptTempoMark();
  const {bpm,setBpm,metro,toggleMetro}=usePracticeAudio();
  const item=musicLibrary.find(entry=>entry.id===params.id);
  // Arriving from Tricky bits (its page, or the list in My Studio): bars to select, which saved bit it was, whether the
  // bars are being changed, whether to open the close-up on them, and which page back returns to.
  const [deepLink,setDeepLink]=useState<{bars?:{from:number;to:number};open?:string;change?:string;closeup?:boolean;back:"tricky-bits"|"studio"}|null>(null);
  useEffect(()=>{
    const query=new URLSearchParams(window.location.search),match=query.get("bars")?.match(/^(\d+)-(\d+)$/);
    const from=query.get("from");
    const next=from==="tricky-bits"||from==="studio"?{bars:match?{from:+match[1],to:+match[2]}:undefined,open:query.get("open")??undefined,change:query.get("change")??undefined,closeup:query.get("closeup")==="1",back:from as "tricky-bits"|"studio"}:null;
    requestAnimationFrame(()=>setDeepLink(next));
  },[params.id]);
  // A numbered piece in a book: back goes to the book, and the header steps
  // to the neighbouring numbers so you can work through it in order.
  const book=item?.book?musicBooks.find(entry=>entry.id===item.book!.id):undefined;
  const siblings=book?bookPieces(book.id):[];
  const position=item?.book?siblings.findIndex(piece=>piece.id===item.id):-1;
  const previous=position>0?siblings[position-1]:undefined,next=position>=0?siblings[position+1]:undefined;
  useEffect(()=>{if(item?.book)recordOpened(item.book.id,item.book.number)},[item?.book]);

  if(item?.excerpt&&!interactive)return <FixedScoreViewer key={item.id} item={item} onInteractive={setInteractive}/>;
  const xmlPassage=item?.excerpt?.passages?.find(p=>p.id===interactive);
  const xmlPath=xmlPassage?.scorePath??item?.scorePath;
  const xmlId=xmlPassage&&xmlPassage.id!==item?.excerpt?.passages?.[0].id?`${item!.id}:${xmlPassage.id}`:item?.id;
  if(!item||!xmlPath)return <main style={{padding:"120px 24px",textAlign:"center"}}><h1>{zh?"乐谱不可用":"Score unavailable"}</h1><p>{zh?"私人乐谱需在设置中输入访问码。":"For private music, enter your access code in Settings."}</p></main>;
  const config:ScoreViewerConfig={
    // The back link already names the book, so the header just says which
    // number; the book's name sits beside the composer under the title.
    title:book?`${book.title} ${item.title}`:pieceTitle(item,zh),
    composer:item.composer,
    ...(item.excerpt?.workLabel?{subtitle:zh?item.excerpt.zhWorkLabel??item.excerpt.workLabel:item.excerpt.workLabel}:{}),
    ...(item.excerpt?.tempoHint?{tempoHint:zh?item.excerpt.zhTempoHint??item.excerpt.tempoHint:item.excerpt.tempoHint}:{}),
    asset:xmlPath,
    practiceGuide:true,
    hideRehearsalMarks:!!item.excerpt,
    sempreStaccatoFromMeasure:item.sempreStaccatoFromMeasure,
    pulsePerMeasure:item.pulsePerMeasure,
    smartDrone:item.smartDrone,
    transposable:true,
    ...(item.accompanimentKind?{accompaniment:{asset:item.fullScorePath??xmlPath,readingPartId:item.readingPartId??"P1",kind:item.accompanimentKind}}:{}),
    id:xmlId!,
    // Per piece, shared by its passages.
    backHref:deepLink?.back==="studio"?"/flute-studio/practice#shelf-tricky":deepLink?`/flute-studio/tricky-bits${deepLink.open?`?open=${encodeURIComponent(deepLink.open)}`:""}`:book?bookPath(book.id):"/flute-studio/music",
    ...(deepLink?.bars?{initialBars:deepLink.bars,...(deepLink.closeup?{initialCloseup:true}:{})}:{}),
    ...(deepLink?.change?{changeBit:deepLink.change}:{}),
    // A book goes on your lists as a whole, from any of its numbers.
    ...(deepLink?.back==="studio"?{backLabel:zh?"我的工作室":"My Studio",backName:zh?"我的工作室":"My Studio"}:deepLink?{backLabel:zh?"精练小节":"Tricky bits",backName:zh?"精练小节":"Tricky bits"}:book?{backLabel:book.title,backName:book.composer.split(" ").pop(),listId:book.id}:{}),
    ...(item.pdfPath?{pdfPath:item.pdfPath}:{}),
    ...(item.defaultTempo?{defaultTempo:item.defaultTempo}:{}),
    ...(item.excerpt&&interactive?{tempoHistoryKey:`excerpt:${item.id}:${interactive}`}:{}),
    ...(composerInfo(item.composer)||item.about?{story:{composer:composerInfo(item.composer),name:composerName(item.composer,zh),year:item.year,about:pieceAbout(item,zh),tempoHint:zh?item.excerpt?.zhTempoHint??item.excerpt?.tempoHint:item.excerpt?.tempoHint}}:{}),
  };
  // Hidden while a book has only one number in (Taffanel, Nov 20: "4 / 1" read as a bug).
  const stepper=book&&item.book&&siblings.length>1?<span className="book-stepper">
    {previous?<Link className="book-stepper__arrow" href={previous.viewerPath!} aria-label={zh?`上一首：第 ${previous.book!.number} 首`:`Previous: No. ${previous.book!.number}`}><PracticeIcon name="previous"/></Link>:<span className="book-stepper__arrow is-off" aria-hidden="true"><PracticeIcon name="previous"/></span>}
    <span className="book-stepper__label" aria-label={zh?`第 ${item.book.number} 首，共 ${siblings.length} 首`:`No. ${item.book.number} of ${siblings.length}`}>{item.book.number} / {siblings.length}</span>
    {next?<Link className="book-stepper__arrow" href={next.viewerPath!} aria-label={zh?`下一首：第 ${next.book!.number} 首`:`Next: No. ${next.book!.number}`}><PracticeIcon name="next"/></Link>:<span className="book-stepper__arrow is-off" aria-hidden="true"><PracticeIcon name="next"/></span>}
  </span>:null;
  if(item.keySections)return <KeyExerciseViewer key={item.id} config={config} sections={item.keySections} stepper={stepper} singleTempo={item.singleTempo} articulations={item.articulations}/>;
  const passageLabel=zh?xmlPassage?.zhLabel??xmlPassage?.label??item.excerpt?.zhPassage??item.excerpt?.passage:xmlPassage?.label??item.excerpt?.passage;
  const excerptTempo=item.excerpt&&interactive?{practiceTempo:{value:showTempo,onChange:setShowTempo},paperTop:showTempo?<ExcerptTempoMark itemId={item.id} passageId={interactive} title={[item.title,passageLabel].filter(Boolean).join(' · ')} tempo={bpm} onChange={setBpm} sounding={metro} onSound={toggleMetro} zh={zh}/>:undefined}:{};
  return <ScoreViewer key={xmlId} config={config} {...excerptTempo} headerActions={()=> <>{stepper}{item.excerpt&&<div className="view-switch format-switch" role="group" aria-label={zh?"乐谱格式":"Score format"}><button aria-pressed={false} onClick={()=>setInteractive(null)}>PDF</button><button aria-pressed={true}>XML</button></div>}</>}/>;
}
