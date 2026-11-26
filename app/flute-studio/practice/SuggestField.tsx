"use client";
import {useEffect,useRef,useState,type ReactNode} from "react";

export type SuggestItem={id:string;title:string;composer:string};

/**
 * One text field that also finds exercises and pieces: type anything and press Enter to use your own words, or pick
 * a match from the list under it (arrow keys work too). Used to add routine steps and to name a focus session.
 */
export function SuggestField({id,items,value,onChange,onText,onPick,placeholder,label,submitLabel,icon,focusOnOpen,onLeave}:{
  id:string;items:SuggestItem[];value:string;onChange:(text:string)=>void;
  /** Enter with your own words. */onText:(text:string)=>void;
  /** A match picked from the list. */onPick:(item:SuggestItem)=>void;
  placeholder:string;label:string;submitLabel:string;icon?:ReactNode;
  /** Focus the field as it appears (it was opened by a button the user just pressed). */focusOnOpen?:boolean;
  /** Left with nothing typed (`blur`), or Escape (`escape`): the caller can put its button back, and after Escape focus it. */onLeave?:(how:"blur"|"escape")=>void;
}){
  // The list opens as soon as you click in (everything you could pick), and narrows as you type.
  const [at,setAt]=useState(-1),[open,setOpen]=useState(Boolean(focusOnOpen));
  const field=useRef<HTMLInputElement>(null);
  useEffect(()=>{if(focusOnOpen)field.current?.focus()},[focusOnOpen]);
  const query=value.trim().toLocaleLowerCase();
  const matches=!open?[]:query?items.filter(item=>`${item.title} ${item.composer}`.toLocaleLowerCase().includes(query)):items;
  const pick=(item:SuggestItem)=>{onPick(item);setAt(-1);setOpen(false)};
  return <div className="suggest-field">
    <form className="routine-add" onSubmit={e=>{e.preventDefault();if(at>=0&&matches[at])pick(matches[at]);else if(value.trim()){onText(value.trim());setAt(-1);setOpen(false)}}}>
      {icon}
      <input value={value} onChange={e=>{onChange(e.target.value);setAt(-1);setOpen(true)}} onFocus={()=>setOpen(true)} onBlur={()=>{setOpen(false);if(!value.trim())onLeave?.("blur")}} ref={field} placeholder={placeholder} aria-label={label}
        role="combobox" aria-expanded={matches.length>0} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={at>=0?`${id}-${at}`:undefined}
        onKeyDown={e=>{
          if(e.key==="ArrowDown"&&matches.length){e.preventDefault();setAt(i=>Math.min(matches.length-1,i+1))}
          else if(e.key==="ArrowUp"&&matches.length){e.preventDefault();setAt(i=>Math.max(-1,i-1))}
          // Escape works like a standard combobox (Nov 26): first it closes the list and keeps what you typed, then it
          // clears the field and leaves. It used to throw the text away on the first press.
          else if(e.key==="Escape"){e.preventDefault();setAt(-1);if(matches.length)setOpen(false);else{onChange("");onLeave?.("escape")}}
        }}/>
      {value.trim()&&<button type="submit">{submitLabel}</button>}
    </form>
    {matches.length>0&&<ul className="routine-suggestions" id={`${id}-list`} role="listbox" aria-label={label}>
      {matches.map((item,i)=><li key={item.id} id={`${id}-${i}`} role="option" aria-selected={i===at}>
        <button type="button" className={i===at?"is-active":""} onMouseDown={e=>e.preventDefault()} onClick={()=>pick(item)}>
          <span>{item.title}<small>{item.composer}</small></span>
        </button>
      </li>)}
    </ul>}
  </div>;
}
