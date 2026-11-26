"use client";
import "./score-tempo-marks.css";
import {useEffect,useLayoutEffect,useState} from "react";
import {TempoPill} from "./TempoPill";
import {RepPill,RepTotal} from "./RepPill";
import type {RepItem} from "../lib/repLog";
/** Phone width, where each pair shows only its numbers until tapped. Keep in step with score-tempo-marks.css. */
const COMPACT="(max-width: 520px)";
export function ScoreTempoMarks({root,version,marks,onChange,onSound,soundingId,zh=false}:{root:HTMLDivElement|null;version:number;marks:{id:string;label:string;tempo:number;/** Count reps of this exercise beside its tempo (RepPill). */rep?:RepItem}[];zh?:boolean;onChange:(id:string,tempo:number)=>void;onSound:(id:string,tempo:number)=>void;soundingId:string|null}){
  // Carries the layout version the positions were measured against. Marks
  // are drawn only while that matches the CURRENT version: toggling them on
  // changes the system spacing, so the score re-engraves under them, and
  // anything still sitting at last layout's coordinates is simply wrong.
  // Better to show nothing for the frame it takes to re-measure — with the
  // fade-in below that reads as the marks arriving, not as them twitching.
  const [spots,setSpots]=useState<{version:number;placed:{id:string;x:number;y:number}[]}>({version:-1,placed:[]});
  // A string, not the array: `marks` is rebuilt on every render of the
  // page, so depending on it directly would re-measure forever.
  const signature=marks.map(m=>m.label).join("|");
  // Measuring the engraving is exactly the "read from an external system"
  // case an effect is for; the positions it finds have to land in state to
  // be rendered, so these setStates are the point rather than a cascade.
  useLayoutEffect(()=>{
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if(!root){setSpots({version,placed:[]});return}
    const rootBox=root.getBoundingClientRect();
    // OSMD draws each words-direction twice at the same spot; keep one.
    const labels:{text:string;rect:DOMRect}[]=[];
    for(const node of root.querySelectorAll<SVGGElement>(".vf-text")){
      const text=node.textContent?.trim();
      if(!text)continue;
      const rect=node.getBoundingClientRect();
      const previous=labels[labels.length-1];
      if(previous&&previous.text===text&&Math.abs(previous.rect.left-rect.left)<1&&Math.abs(previous.rect.top-rect.top)<1)continue;
      labels.push({text,rect});
    }
    let cursor=0;
    const placed:{id:string;x:number;y:number}[]=[];
    for(const mark of marks){
      const index=labels.findIndex((label,i)=>i>=cursor&&label.text===mark.label);
      if(index<0)continue;
      cursor=index+1;
      const rect=labels[index].rect;
      // Sat beside the name to begin with, which put it right where a high
      // note's ledger lines reach up. Its own lane directly above the name
      // is the one band in a block that nothing engraved occupies.
      // With a rep pill beside it (and the tempo pill's trend button) the group is up to ~250px wide with the all-time total: near the right edge, slide it back so it stays on the page.
      const room=0; // real width measured after drawing (ref below)
      placed.push({id:mark.id,x:Math.max(0,Math.min(rect.left-rootBox.left,rootBox.width-room)),y:rect.top-rootBox.top-3});
    }
    setSpots({version,placed});
    // marks is intentionally excluded — `signature` stands in for it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[root,version,signature]);
  // soundingId only says the metronome is on at that exercise's tempo; the
  // toolbar's metronome button gets there too. A pill lights up only when it
  // started the click itself (iPad, Oct 29: the toolbar lit the pill as well).
  // Cleared when the metronome stops, so the toolbar can't relight it later.
  const [owned,setOwned]=useState<string|null>(null);
  const [lastSounding,setLastSounding]=useState(soundingId);
  if(lastSounding!==soundingId){
    setLastSounding(soundingId);
    // A pill's own start arrives a render after the tap (null, then its id); only a change away from a sounding id ends ownership.
    if(lastSounding!==null&&owned&&soundingId!==owned)setOwned(null);
  }
  // Phone (COMPACT below, and score-tempo-marks.css): two full tempo + tally pairs don't fit on one line, so each pair
  // shows just its numbers. A tap opens that pair's − and + (it floats over its neighbour); a tap elsewhere closes it.
  // The metronome icon still sounds straight away. A tap on the tally opens rather than counts, so scrolling can't add reps.
  const [openId,setOpenId]=useState<string|null>(null);
  useEffect(()=>{
    if(!openId)return;
    const away=(event:PointerEvent)=>{if(!(event.target as Element|null)?.closest?.(`[data-mark="${CSS.escape(openId)}"]`))setOpenId(null)};
    document.addEventListener("pointerdown",away,true);
    return()=>document.removeEventListener("pointerdown",away,true);
  },[openId]);
  const byId=new Map(marks.map(m=>[m.id,m]));
  return <>{(spots.version===version?spots.placed:[]).map(spot=>{
    const mark=byId.get(spot.id);
    if(!mark)return null;
    // The same action as the metronome button on this exercise's Tempos row: take the tempo from here, and click.
    // The clamp above guesses the group's width; once drawn, measure it and keep the whole group on the page.
    return <span key={spot.id} data-mark={spot.id} className={openId===spot.id?"score-tempo-mark is-open":"score-tempo-mark"} style={{left:spot.x,top:spot.y}}
      onClickCapture={event=>{
        if(openId===spot.id||!window.matchMedia(COMPACT).matches)return;
        if((event.target as Element).closest(".tempo-pill__sound"))return;
        event.preventDefault();event.stopPropagation();setOpenId(spot.id);
      }} ref={el=>{
      if(!el||!root)return;
      const max=root.getBoundingClientRect().width-el.offsetWidth;
      el.style.left=`${Math.max(0,Math.min(spot.x,max))}px`;
    }}>
      <TempoPill label={mark.label} tempo={mark.tempo} sounding={owned===spot.id} onSound={()=>{
        // Already clicking at this tempo from the toolbar: take it over rather than stopping it.
        if(soundingId===spot.id&&owned!==spot.id){setOwned(spot.id);onChange(spot.id,mark.tempo);return}
        setOwned(soundingId===spot.id?null:spot.id);onSound(spot.id,mark.tempo)}} onChange={value=>onChange(spot.id,value)} history={mark.rep?.key}/>
      {mark.rep&&<RepPill item={mark.rep} tempo={mark.tempo} zh={zh}/>}
      {mark.rep&&<RepTotal item={mark.rep} zh={zh}/>}
    </span>;
  })}</>;
}
