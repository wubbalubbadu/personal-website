"use client";
import {useState} from "react";
import {usePendingSessions,savePending,discardPending} from "../lib/practiceClock";

const minutes=(total:number,zh:boolean)=>{const seconds=Math.round(total),m=Math.floor(seconds/60),s=seconds%60;return zh?(m?`${m} 分 ${s} 秒`:`${s} 秒`):(m?`${m} min ${s} s`:`${s} s`)};

/**
 * A finished stretch of the practice clock, waiting: its name in one field (type to rename it: "Long tones", "Syrinx
 * opening"), the time beside it, then Discard or Save into your practice log. Nov 23: no note field and no separate
 * rows ("a billion texts"); a note is added afterwards from the day in My Studio (+ Note). Shows the oldest one
 * waiting; more follow one by one. The top bar shows it in the recorder's floating panel, My Studio in the timer card.
 */
export function SessionReview({zh}:{zh:boolean}){
  const pending=usePendingSessions(),session=pending[0];
  const [name,setName]=useState(""),[forId,setForId]=useState<string|null>(null);
  if(!session)return null;
  // The name typed belongs to the session it was typed for; the next one starts from its own name.
  const typed=forId===session.id?name:null;
  const clockName=session.title==="Practice"?"":session.title;
  const save=()=>{savePending(session.id,"",typed??clockName);setForId(null)};
  return <div className="session-review session-review--line">
    <label className="session-review__name">
      <input value={typed??clockName} onChange={event=>{setForId(session.id);setName(event.target.value)}} onKeyDown={event=>{if(event.key==="Enter")save()}}
        placeholder={zh?"练了什么？":"What did you practise?"} aria-label={zh?"这次练习的名字":"Name this practice"}/>
      <span>{minutes(session.durationSeconds,zh)}</span>
    </label>
    {pending.length>1&&<small className="session-review__more">{zh?`还有 ${pending.length-1} 个`:`${pending.length-1} more`}</small>}
    <div className="recorder-actions">
      <button type="button" className="recorder-delete" onClick={()=>{discardPending(session.id);setForId(null)}}>{zh?"不保存":"Discard"}</button>
      <button type="button" className="recorder-save" onClick={save}>{zh?"保存":"Save"}</button>
    </div>
  </div>;
}
