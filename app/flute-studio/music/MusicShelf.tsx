"use client";

import Link from "next/link";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {composerName,pieceTitle,type MusicItem} from "../../../content/music-library";
import {StatusButton} from "../components/StatusButton";
import {STATUSES,STATUS_LABELS,STATUS_TONES,setStatus,useStatusEntries,type MusicStatus} from "../lib/musicStatus";
import {useBookProgress} from "../lib/bookProgress";

/** Shelf order (Dec 2): what you're playing now on top, then what's next, then what you've learned. */
const SHELF_ORDER:MusicStatus[]=["working","want","learned"];
import "./music-shelf.css";

const STORE_KEY="cookie:music-status:v1",STORE_EVENT="cookie:music-status";

/**
 * Your three lists as three shelves, one above another: Want to learn, Working on, Learned (Nov 12, printed ink
 * style). Each piece stands on its shelf as a printed score cover: paper, a thin double rule, the title in serif and
 * the composer in small caps. A full shelf scrolls sideways. Moving a piece is the list button on its cover, the
 * same one as everywhere else; on a wide screen a cover can also be dragged to another shelf. A piece that has just
 * arrived on Learned gets a tick.
 */
export default function MusicShelf({items,zh,focus,filtered}:{items:MusicItem[];zh:boolean;focus?:MusicStatus;filtered:boolean}){
  const entries=useStatusEntries();
  const byId=new Map(items.map(item=>[item.id,item]));
  // Most recently moved first, so what you just put on a list is at the top of it.
  const columns=Object.fromEntries(STATUSES.map(status=>[status,entries.filter(entry=>entry.status===status&&byId.has(entry.id)).map(entry=>byId.get(entry.id)!)])) as Record<MusicStatus,MusicItem[]>;
  const nothingListed=!entries.some(entry=>byId.has(entry.id));

  // What arrived on a list since the shelf opened, for a moment, so it can animate in. Read from the store's own
  // change event (not a render), comparing each entry's time with the last one seen.
  const [fresh,setFresh]=useState<Record<string,MusicStatus>>({});
  useEffect(()=>{
    const latest=()=>{try{return JSON.parse(localStorage.getItem(STORE_KEY)||"{}") as Record<string,{status:MusicStatus|null;at:number}>}catch{return {}}};
    let seen=Math.max(0,...Object.values(latest()).map(entry=>Number(entry?.at)||0));
    const timers:number[]=[];
    const onChange=()=>{
      const arrived:Record<string,MusicStatus>={};
      for(const [id,entry] of Object.entries(latest())){
        const at=Number(entry?.at)||0;
        if(at>seen&&entry.status)arrived[id]=entry.status;
        seen=Math.max(seen,at);
      }
      if(!Object.keys(arrived).length)return;
      setFresh(current=>({...current,...arrived}));
      timers.push(window.setTimeout(()=>setFresh(current=>{const next={...current};for(const id of Object.keys(arrived))if(next[id]===arrived[id])delete next[id];return next}),1600));
    };
    window.addEventListener(STORE_EVENT,onChange);
    return()=>{window.removeEventListener(STORE_EVENT,onChange);timers.forEach(clearTimeout)};
  },[]);

  // Opened from a list link (the rail's Want to learn, My Studio): bring that shelf into view; it glows once.
  const board=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    if(!focus)return;
    board.current?.querySelector<HTMLElement>(`[data-status="${focus}"]`)?.scrollIntoView({block:"nearest"});
  },[focus]);

  // Dragging is a shortcut for a mouse or a pencil on a wide screen; the list button does the same job everywhere.
  const [dragging,setDragging]=useState<string|null>(null);
  const [over,setOver]=useState<MusicStatus|null>(null);
  const drop=(status:MusicStatus,event:React.DragEvent)=>{
    event.preventDefault();
    const id=event.dataTransfer.getData("text/x-cookie-piece")||dragging;
    setOver(null);setDragging(null);
    if(id&&columns[status].every(item=>item.id!==id))setStatus(id,status);
  };

  return <>
    {nothingListed&&!filtered&&<p className="music-shelf__hint">{zh?"在列表里点曲目旁的 +，它就会出现在这里。":"Tap + beside any piece in the List and it lands here."}</p>}
    <div className="music-shelf" ref={board}>
      {SHELF_ORDER.map(status=><section key={status} data-status={status}
        className={`music-shelf__column${over===status?" is-over":""}${focus===status?" is-focus":""}`}
        aria-label={STATUS_LABELS[status][zh?"zh":"en"]}
        onDragOver={event=>{if(!dragging)return;event.preventDefault();event.dataTransfer.dropEffect="move";if(over!==status)setOver(status)}}
        onDragLeave={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node))setOver(current=>current===status?null:current)}}
        onDrop={event=>drop(status,event)}>
        <h2 className="music-shelf__head"><i className="status-dot" data-tone={STATUS_TONES[status]} aria-hidden="true"/>{STATUS_LABELS[status][zh?"zh":"en"]}<span key={columns[status].length}>{columns[status].length}</span></h2>
        <div className="music-shelf__cards">
          {columns[status].map((item,i)=><ShelfCard key={item.id} item={item} tone={CLOTH[(i*3+(status==='working'?1:status==='learned'?2:0))%CLOTH.length]} zh={zh} arrived={fresh[item.id]===status?status:undefined}
            dragging={dragging===item.id} onDrag={setDragging}/>)}
          {/* An empty shelf says so in a quiet printed line; it is also where a dragged cover can land. */}
          {!columns[status].length&&<p className="music-shelf__empty">{zh?"还没有曲目":"Nothing here yet"}</p>}
        </div>
      </section>)}
    </div>
  </>;
}

/** Cloth colours stepped three at a time, so books standing side by side never share one. */
const CLOTH=["lilac","pink","sage","blue","peach","teal","butter","periwinkle"] as const;

function ShelfCard({item,tone,zh,arrived,dragging,onDrag}:{item:MusicItem;tone:string;zh:boolean;arrived?:MusicStatus;dragging:boolean;onDrag:(id:string|null)=>void}){
  const exercise=item.exercise;
  const title=exercise&&zh?exercise.zhTitle:pieceTitle(item,zh);
  const detail=composerName(item.composer,zh);
  const className=`music-shelf__card${arrived?" is-arrived":""}${arrived==="learned"?" is-learned-now":""}${dragging?" is-dragging":""}`;
  // A printed cover: title, a short rule, the composer. The List view carries the tags.
  const body=<>
    <b>{title}</b>
    {detail&&<small>{detail}</small>}
    {item.bookCount?<BookProgress id={item.id} count={item.bookCount} zh={zh}/>:null}
  </>;
  // Each book its own cloth, like a real shelf (Nov 23), by its place on the shelf so neighbours always differ.
  // Colouring by tag left a shelf of classical pieces all one lilac; by id, colours clustered.
  return <article className={className} data-tone={tone} draggable={!!item.viewerPath}
    onDragStart={event=>{event.dataTransfer.setData("text/x-cookie-piece",item.id);event.dataTransfer.effectAllowed="move";onDrag(item.id)}}
    onDragEnd={()=>onDrag(null)}>
    {item.viewerPath?<Link className="music-shelf__main" href={item.viewerPath} draggable={false}>{body}</Link>:<span className="music-shelf__main">{body}</span>}
    <StatusButton id={item.id} zh={zh} compact/>
    {arrived==="learned"&&<svg className="music-shelf__tick" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11"/><path d="m7.5 12.4 3 3 6-6.6"/></svg>}
  </article>;
}

/** A book's numbers you have marked done, as a thin bar and "4 of 15". */
function BookProgress({id,count,zh}:{id:string;count:number;zh:boolean}){
  const done=Math.min(count,useBookProgress(id).done.length);
  return <span className="music-shelf__book" aria-label={zh?`已完成 ${done}/${count}`:`${done} of ${count} done`}>
    <span className="music-shelf__bar"><i style={{width:`${done/count*100}%`}}/></span>
    <span aria-hidden="true">{zh?`${done}/${count}`:`${done} of ${count}`}</span>
  </span>;
}
