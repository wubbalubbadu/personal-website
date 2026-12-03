"use client";
import {useCallback,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {createPortal} from "react-dom";
import {returnFocus} from "../lib/focusTrap";

/** Shared button-anchored settings surface; edits do not dismiss the panel. */
export function ReaderPopover({label,trigger,children,className="",panelClassName="",open:controlledOpen,onOpenChange}:{label:string;trigger:ReactNode;children:ReactNode;className?:string;panelClassName?:string;open?:boolean;onOpenChange?:(open:boolean)=>void}){
  const panel=useRef<HTMLDivElement>(null),button=useRef<HTMLButtonElement>(null);
  // Opened from the keyboard (Enter/Space give a click with detail 0): focus moves into the panel, which is portaled
  // to the end of the page and would otherwise be out of Tab reach.
  const byKey=useRef(false);
  const [uncontrolledOpen,setUncontrolledOpen]=useState(false),[placed,setPlaced]=useState(false),[position,setPosition]=useState<{left:number;top:number;width:number;maxHeight?:number}>({left:12,top:60,width:360});
  const open=controlledOpen??uncontrolledOpen;
  const setOpen=useCallback((value:boolean|((previous:boolean)=>boolean))=>{
    const next=typeof value==="function"?value(open):value;
    if(controlledOpen===undefined)setUncontrolledOpen(next);
    onOpenChange?.(next);
  },[open,controlledOpen,onOpenChange]);
  // On a phone the panel is a bottom sheet (studio-shell.css): it slides
  // away rather than vanishing, and its grip can be dragged down to close
  // it, like the tools panel's sheet.
  const [closing,setClosing]=useState(false),[dragY,setDragY]=useState(0);
  const drag=useRef<{start:number;pointer:number}|null>(null);
  const isSheet=()=>typeof window!=="undefined"&&window.matchMedia("(max-width:760px)").matches;
  const close=useCallback(()=>{
    if(!isSheet()){setOpen(false);return}
    setClosing(true);
    window.setTimeout(()=>{setClosing(false);setDragY(0);setOpen(false)},280);
  },[setOpen]);
  const grip={
    onPointerDown:(event:React.PointerEvent<HTMLDivElement>)=>{drag.current={start:event.clientY,pointer:event.pointerId};event.currentTarget.setPointerCapture(event.pointerId)},
    onPointerMove:(event:React.PointerEvent<HTMLDivElement>)=>{if(drag.current)setDragY(Math.max(0,event.clientY-drag.current.start))},
    onPointerUp:()=>{if(!drag.current)return;drag.current=null;if(dragY>70)close();else setDragY(0)},
    onPointerCancel:()=>{drag.current=null;setDragY(0)},
  };
  // Placement runs in a LAYOUT effect, before the browser paints: a plain
  // effect let the panel paint once at its default {left:12,top:60} — a
  // full panel flashing in the top-left corner before jumping under its
  // button, most visible on a fresh load when nothing is warm yet. The
  // `placed` gate covers the rest: until the first measurement lands the
  // panel is laid out but not painted.
  useLayoutEffect(()=>{
    // Reset the pre-paint placement gate when the controlled panel closes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if(!open){setPlaced(false);return}
    // Anchors to the trigger's LEFT edge (clamped to stay on-screen) rather
    // than its right edge — a trigger sitting anywhere left-of-center would
    // otherwise force the panel's right edge to hug it, dragging the whole
    // panel off toward the left screen edge instead of opening under the
    // button that was actually clicked.
    // The panel has no internal scrollbar (by design — see reader-settings-panel
    // in reader-workspace.css), so a tall one (e.g. Practice tempos expanded)
    // can run past the bottom of a short window with no way to reach the rest
    // of it. Pull `top` up — using the panel's own measured height, which
    // changes whenever an accordion section opens/closes — so its bottom edge
    // never passes the viewport; only floors at 12px from the top, which for
    // genuinely taller-than-the-screen content is the best that's possible
    // without reintroducing a scrollbar.
    function place(){
      const rect=button.current?.getBoundingClientRect();if(!rect)return;
      const width=Math.min(360,window.innerWidth-24);
      const height=panel.current?.getBoundingClientRect().height??0;
      // Stay under the button and cap the height (Dec 2). Lifting the panel by its own height made it jump up and down
      // every time its contents changed (a saved set, an articulation), once it was taller than the room below. Only a
      // button with little room under it (under 280px) still lifts its panel.
      const below=window.innerHeight-rect.bottom-8-12;
      const anchored=below>=280;
      const top=anchored?rect.bottom+8:Math.max(12,Math.min(rect.bottom+8,window.innerHeight-height-12));
      const maxHeight=anchored?below:undefined;
      const left=Math.max(12,Math.min(rect.left,window.innerWidth-width-12));
      // Same spot: keep the old object, so a height glide (a resize every frame) doesn't re-render the panel's contents every frame.
      setPosition(previous=>previous.width===width&&previous.left===left&&previous.top===top&&previous.maxHeight===maxHeight?previous:{width,left,top,maxHeight});setPlaced(true);
    }
    function outside(event:PointerEvent){const node=event.target as Node;if(!panel.current?.contains(node)&&!button.current?.contains(node))close()}
    const focusables=()=>[...(panel.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select,textarea,a[href],[tabindex]:not([tabindex="-1"])')??[])].filter(el=>el.offsetParent!==null);
    function key(event:KeyboardEvent){
      if(event.key==="Escape"){close();returnFocus(button.current);return}
      // Tab past the last control, or Shift+Tab before the first, goes back to the trigger and closes the panel.
      if(event.key!=="Tab"||!panel.current?.contains(document.activeElement))return;
      const items=focusables(),edge=event.shiftKey?items[0]:items.at(-1);
      if(document.activeElement===edge){event.preventDefault();close();returnFocus(button.current)}
    }
    if(byKey.current){byKey.current=false;requestAnimationFrame(()=>focusables()[0]?.focus())}
    place();document.addEventListener("pointerdown",outside,true);document.addEventListener("keydown",key);window.addEventListener("resize",place);
    // Content changes (a tab, an accordion) used to snap the panel to its new height. Glide from the old height to
    // the new one instead (Nov 23, phone sheet felt abrupt). ResizeObserver runs after layout but before paint, so
    // the animation starts from the height that was on screen. Skipped while dragging and with reduced motion.
    let shownHeight=0,glide:Animation|null=null;
    const smooth=()=>{
      const node=panel.current;if(!node)return;
      const next=node.offsetHeight;
      const from=glide?parseFloat(getComputedStyle(node).height):shownHeight;
      shownHeight=next;
      if(!from||Math.abs(from-next)<2||node.classList.contains("is-dragging")||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
      glide?.cancel();
      glide=node.animate([{height:`${from}px`,overflow:"hidden"},{height:`${next}px`,overflow:"hidden"}],{duration:240,easing:"cubic-bezier(.32,.72,0,1)"});
      glide.onfinish=()=>{glide=null};
    };
    // Dec 2: watch what is inside the panel, not the panel. The glide animates the panel's own height, which fired the
    // observer again in the same frame ("ResizeObserver loop completed with undelivered notifications", e.g. Restore
    // defaults in Customize scales). The content's size only changes when the content does.
    const resize=panel.current&&new ResizeObserver(()=>{place();smooth()});
    if(panel.current&&resize)for(const child of Array.from(panel.current.children))resize.observe(child);
    return()=>{resize?.disconnect();document.removeEventListener("pointerdown",outside,true);document.removeEventListener("keydown",key);window.removeEventListener("resize",place)};
  },[open,close]);
  return <span className="reader-popover-anchor"><button ref={button} type="button" className={className} aria-label={label} data-tip={label} aria-expanded={open} onClick={event=>{if(open){close();return}byKey.current=event.detail===0;setOpen(true)}}>{trigger}</button>{open&&createPortal(<div ref={panel} role="dialog" aria-label={label} className={`reader-settings-panel ${panelClassName}${closing?" is-closing":""}${dragY&&!closing?" is-dragging":""}`} style={{...position,visibility:placed?"visible":"hidden",...(dragY?{transform:`translateY(${dragY}px)`}:{})}}><div className="reader-sheet-grip" aria-hidden="true" {...grip}><span/></div><div className="reader-panel-heading"><strong>{label}</strong></div>{children}</div>,document.fullscreenElement??document.body)}</span>;
}
