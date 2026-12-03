"use client";
import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {createPortal} from "react-dom";
import {returnFocus} from "../lib/focusTrap";
import {SORTS,SORT_LABELS,type SortBy} from "../lib/sortMusic";
import "./status-button.css";
import "./sort-menu.css";

/**
 * Sort (Dec 3): a soft pill naming the current order, opening a short pick-one menu (Title, Composer, Year). The
 * menu is the list button's menu (status-button__menu), so the two menus in the Library look alike.
 */
export function SortMenu({value,onChange,zh}:{value:SortBy;onChange:(next:SortBy)=>void;zh:boolean}){
  const [open,setOpen]=useState(false);
  const wrap=useRef<HTMLSpanElement>(null),menu=useRef<HTMLSpanElement>(null),trigger=useRef<HTMLButtonElement>(null);
  const [position,setPosition]=useState({left:0,top:0,placed:false});
  useLayoutEffect(()=>{
    if(!open)return;
    const place=()=>{
      const anchor=wrap.current?.getBoundingClientRect(),height=menu.current?.offsetHeight;
      if(!anchor||!height)return;
      const width=190,gap=8,margin=8;
      setPosition({left:Math.max(margin,Math.min(anchor.right-width,window.innerWidth-width-margin)),top:Math.min(anchor.bottom+gap,window.innerHeight-height-margin),placed:true});
    };
    place();window.addEventListener("resize",place);window.addEventListener("scroll",place,true);
    return()=>{window.removeEventListener("resize",place);window.removeEventListener("scroll",place,true)};
  },[open]);
  useEffect(()=>{
    if(!open)return;
    const away=(event:PointerEvent)=>{if(!wrap.current?.contains(event.target as Node)&&!menu.current?.contains(event.target as Node))setOpen(false)};
    const key=(event:KeyboardEvent)=>{if(event.key==="Escape"){setOpen(false);returnFocus(trigger.current)}};
    window.addEventListener("pointerdown",away);window.addEventListener("keydown",key);
    return()=>{window.removeEventListener("pointerdown",away);window.removeEventListener("keydown",key)};
  },[open]);
  const label=SORT_LABELS[value][zh?"zh":"en"];
  return <span className="sort-menu" ref={wrap}>
    <button ref={trigger} type="button" className="sort-menu__trigger" aria-haspopup="menu" aria-expanded={open}
      aria-label={zh?`排序：${label}`:`Sort by ${label}`} onClick={()=>setOpen(value=>!value)}>
      <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6.5 4v12M3.8 13.3 6.5 16l2.7-2.7M13.5 16V4M10.8 6.7 13.5 4l2.7 2.7"/></svg>
      <span>{label}</span>
    </button>
    {open&&createPortal(<span ref={menu} className="status-button__menu sort-menu__menu" role="menu" style={{left:position.left,top:position.top,visibility:position.placed?"visible":"hidden"}}>
      <small>{zh?"排序":"Sort by"}</small>
      {SORTS.map(option=><button key={option} type="button" role="menuitemradio" aria-checked={value===option} className={value===option?"is-on":""}
        onClick={()=>{onChange(option);setOpen(false);returnFocus(trigger.current)}}>
        <span>{SORT_LABELS[option][zh?"zh":"en"]}</span>
        {value===option&&<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5.5 10.4 3 3 6-6.6"/></svg>}
      </button>)}
    </span>,document.body)}
  </span>;
}
