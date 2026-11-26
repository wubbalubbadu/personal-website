"use client";
import {useLayoutEffect} from "react";

/**
 * Lines up the key names ("E Major", "F♯ Major") that start a line on the staff's left edge (Melodies, Nov 23).
 * OSMD puts a words direction over the first note, and the first note sits further right the more sharps or flats
 * the key signature has, so the names zigzagged down the page. Each name within a short reach of its line's start
 * is slid left in place (an SVG transform), so the engraved font and size stay; a name in the middle of a line
 * (Continue from previous) is left where it is.
 *
 * Runs from a MutationObserver, not after React's next render, so the names never show in the old spot first (they
 * used to jump left a moment after). The observer only books one pass per frame (requestAnimationFrame runs before
 * the paint): measuring on every mutation while OSMD drew made a long melody render very slowly (Nov 23).
 */
function align(root:HTMLElement,names:Set<string>){
  // A clef is drawn only at the start of a line, so each clef marks where a line begins.
  const clefs=[...root.querySelectorAll<SVGGElement>(".vf-clef")].map(clef=>clef.getBoundingClientRect());
  for(const node of root.querySelectorAll<SVGGElement>(".vf-text")){
    if(node.hasAttribute("data-key-aligned")||!names.has(node.textContent?.trim()??""))continue;
    const rect=node.getBoundingClientRect();
    // The line this name belongs to: the nearest clef below it (the treble clef reaches up past the staff).
    const clef=clefs.filter(c=>c.bottom>=rect.bottom).sort((a,b)=>a.top-b.top)[0];
    if(!clef||clef.top-rect.bottom>120)continue;
    const shift=rect.left-clef.left;
    node.setAttribute("data-key-aligned","");
    // Only names at a line's start (after the clef and key signature): the widest signature is about 140px.
    if(shift<=0||shift>180)continue;
    const scale=(node.ownerSVGElement?.getScreenCTM()?.a)||1;
    // Slid left, a name over a low first note would sit on the clef's top curl (Debussy, Nov 23): lift it clear.
    const lift=Math.max(0,rect.bottom-(clef.top-3));
    node.setAttribute("transform",`translate(${-shift/scale} ${-lift/scale})`);
  }
}

export function KeyNameAlign({root,version,labels}:{root:HTMLDivElement|null;version:number;labels:string[]}){
  const signature=labels.join("|");
  useLayoutEffect(()=>{
    if(!root)return;
    const names=new Set(signature.split("|"));
    let frame=0;
    const book=()=>{if(!frame)frame=requestAnimationFrame(()=>{frame=0;align(root,names)})};
    align(root,names);
    const observer=new MutationObserver(book);
    observer.observe(root,{childList:true,subtree:true});
    return()=>{observer.disconnect();cancelAnimationFrame(frame)};
  },[root,version,signature]);
  return null;
}
