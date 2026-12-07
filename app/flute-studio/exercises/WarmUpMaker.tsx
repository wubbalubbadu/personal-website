"use client";
import {useState} from "react";
import {useRouter} from "next/navigation";
import {Dialog} from "../components/Dialog";
import {DEFAULT_PLAN,LENGTHS,WARM_UP_AREAS,planQuery,planRecipe,type WarmUpArea,type WarmUpLength,type WarmUpPlan,type WarmUpRegister} from "../lib/warmUp";

/**
 * Build my own warm-up. Dec 3: a button with a one-question bubble. Dec 7 (her ask: "it should be like a pop-up window
 * with a survey"): one list row at the end of the Exercises tab opens a Dialog (a bottom sheet on phones) with four
 * short questions: how long, what to lean on (or balanced), which part of the flute, and whether to breathe first.
 * The answers go into the warm-up page's address, so Shuffle there keeps them. Exercises always run easy to hard.
 */
const LENGTH_WORDS:Record<WarmUpLength,[string,string]>={short:["Short","短"],medium:["Medium","中"],long:["Long","长"]};
const AREA_WORDS:Record<WarmUpArea,[string,string,string,string]>={
  tone:["Tone","音色","More long tones","多些长音"],
  technique:["Technique","技巧","More scales and arpeggios","多些音阶和琶音"],
  melody:["Melodies","旋律","More lyrical playing","多些抒情旋律"],
  articulation:["Articulation","吐音","Tongued and slurred patterns","吐音与连音的组合"],
};
const REGISTER_WORDS:Record<WarmUpRegister,[string,string]>={whole:["Whole flute","全音域"],low:["Low","低音区"],high:["High","高音区"]};
const KIND_WORDS:Record<string,[string,string,string,string]>={
  breathing:["breathing","呼吸","breathing","呼吸"],"long-tone":["long tone","长音","long tones","长音"],scale:["scale","音阶","scales","音阶"],
  arpeggio:["arpeggio","琶音","arpeggios","琶音"],melody:["melody","旋律","melodies","旋律"],book:["book exercise","练习曲","book exercises","练习曲"],
};

export default function WarmUpMaker({zh}:{zh:boolean}){
  const router=useRouter();
  const [open,setOpen]=useState(false);
  const [plan,setPlan]=useState<WarmUpPlan>(DEFAULT_PLAN);
  const set=(change:Partial<WarmUpPlan>)=>setPlan(current=>({...current,...change}));
  const toggleArea=(area:WarmUpArea)=>set({areas:plan.areas.includes(area)?plan.areas.filter(a=>a!==area):[...plan.areas,area]});
  const recipe=planRecipe(plan);
  // "1 long tone, 2 scales, 1 arpeggio..." so the answers visibly change what you get.
  const summary=recipe.map(([kind,n])=>{const w=KIND_WORDS[kind];return zh?`${n} 个${w[1]}`:`${n} ${n===1?w[0]:w[2]}`}).join(zh?"、":", ");
  const title=zh?"给自己编一套热身":"Build my own warm-up";
  const build=()=>router.push(`/flute-studio/exercises/warm-up?${planQuery(plan,1+Math.floor(Math.random()*1e6))}`);
  return <div className="warm-up-maker">
    <button type="button" className="warm-up-maker__row" onClick={()=>setOpen(true)}>
      <strong>{title}</strong>
      <small>{zh?"选长度和想多练的部分，从易到难排好":"Pick a length and what to work on, set out easy to hard"}</small>
    </button>
    {open&&<Dialog label={title} closeLabel={zh?"关闭":"Close"} onClose={()=>setOpen(false)} title={<h2>{title}</h2>} panelClassName="warm-up-survey">
      <div className="warm-up-survey__body">
        <section>
          <h3>{zh?"多长时间？":"How long?"}</h3>
          <div className="view-switch" role="group" aria-label={zh?"长度":"Length"}>
            {(Object.keys(LENGTHS) as WarmUpLength[]).map(length=><button key={length} type="button" aria-pressed={plan.length===length} data-autofocus={plan.length===length||undefined} onClick={()=>set({length})}>{LENGTH_WORDS[length][zh?1:0]}</button>)}
          </div>
          <p className="warm-up-survey__note">{zh?`大约 ${LENGTHS[plan.length].minutes} 分钟，${LENGTHS[plan.length].steps} 项练习`:`About ${LENGTHS[plan.length].minutes} minutes, ${LENGTHS[plan.length].steps} exercises`}</p>
        </section>
        <section>
          <h3>{zh?"想多练什么？":"What would you like more of?"}</h3>
          <div className="warm-up-survey__areas">
            <button type="button" aria-pressed={!plan.areas.length} onClick={()=>set({areas:[]})}><strong>{zh?"均衡":"Balanced"}</strong><small>{zh?"每样都来一点":"A bit of everything"}</small></button>
            {WARM_UP_AREAS.map(area=><button key={area} type="button" aria-pressed={plan.areas.includes(area)} onClick={()=>toggleArea(area)}>
              <strong>{AREA_WORDS[area][zh?1:0]}</strong><small>{AREA_WORDS[area][zh?3:2]}</small>
            </button>)}
          </div>
        </section>
        <section>
          <h3>{zh?"哪个音区？":"Which part of the flute?"}</h3>
          <div className="view-switch" role="group" aria-label={zh?"音区":"Register"}>
            {(Object.keys(REGISTER_WORDS) as WarmUpRegister[]).map(register=><button key={register} type="button" aria-pressed={plan.register===register} onClick={()=>set({register})}>{REGISTER_WORDS[register][zh?1:0]}</button>)}
          </div>
        </section>
        <section className="warm-up-survey__row">
          <h3>{zh?"先做呼吸练习":"Breathe first"}</h3>
          <div className="view-switch" role="group" aria-label={zh?"先做呼吸练习":"Breathe first"}>
            <button type="button" aria-pressed={plan.breathing} onClick={()=>set({breathing:true})}>{zh?"是":"Yes"}</button>
            <button type="button" aria-pressed={!plan.breathing} onClick={()=>set({breathing:false})}>{zh?"否":"No"}</button>
          </div>
        </section>
        <div className="warm-up-survey__foot">
          <p className="warm-up-survey__note">{summary}{zh?"，从易到难。":", easy to hard."}</p>
          <button type="button" className="action-button warm-up-survey__build" onClick={build}>{zh?"开始热身":"Build my warm-up"}</button>
        </div>
      </div>
    </Dialog>}
  </div>;
}
