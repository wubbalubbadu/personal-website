"use client";
import {useRef} from "react";

/**
 * Drag a note up or down on its staff to change it (Dec 5, fingering and trill charts). Each `stepPx` of vertical
 * travel is one step through the chart's own note list (half steps), so the note follows the finger roughly a staff
 * position at a time. Up is higher. A tap without movement does nothing, so the staff can still be tapped or scrolled
 * past with a sideways swipe; only the staff box itself takes the gesture (touch-action: pan-x in the CSS).
 *
 * Returns pointer handlers to spread on the staff element. `move(by)` gets the net steps of one pointer move (positive is
 * up); the chart applies it with a functional state update and stops at the ends of its list.
 */
export function useNoteDrag(move:(by:number)=>void,stepPx=7){
  const drag=useRef<{id:number;y:number}|null>(null);
  return {
    onPointerDown(event:React.PointerEvent<HTMLElement>){
      if(event.button!==0)return;
      drag.current={id:event.pointerId,y:event.clientY};
      try{event.currentTarget.setPointerCapture(event.pointerId)}catch{/* A pointer that is already gone: the drag still works while it stays over the staff. */}
    },
    onPointerMove(event:React.PointerEvent<HTMLElement>){
      const current=drag.current;
      if(!current||current.id!==event.pointerId)return;
      // Screen y grows downward; a note going up the staff is a negative dy.
      const steps=Math.trunc((current.y-event.clientY)/stepPx);
      if(!steps)return;
      current.y-=steps*stepPx;
      move(steps);
    },
    onPointerUp(event:React.PointerEvent<HTMLElement>){if(drag.current?.id===event.pointerId)drag.current=null},
    onPointerCancel(){drag.current=null},
  };
}
