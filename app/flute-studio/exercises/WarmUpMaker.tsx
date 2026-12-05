"use client";
import {useRouter} from "next/navigation";
import {ReaderPopover} from "../components/ReaderPopover";
import type {WarmUpFocus} from "../lib/warmUp";

/**
 * Build my own warm-up (Dec 3): one button at the bottom of the Exercises tab. It opens a bubble with one question,
 * and the answer opens the warm-up as one page of music (exercises/warm-up). Each build is a new pick.
 */
const CHOICES:{id:WarmUpFocus;en:string;zh:string;line:string;zhLine:string}[]=[
  {id:"balanced",en:"Balanced",zh:"均衡",line:"A long tone, scales, an arpeggio, a melody and a book exercise",zhLine:"长音、音阶、琶音、一段旋律和一首练习曲"},
  {id:"tone",en:"Tone and melody",zh:"音色与旋律",line:"More long tones and melodies, a Moyse exercise",zhLine:"多些长音和旋律，加一首莫伊斯"},
  {id:"technique",en:"Technique",zh:"技巧",line:"More scales and arpeggios, a Taffanel or Reichert",zhLine:"多些音阶和琶音，加一首塔法内尔或赖歇特"},
];

export default function WarmUpMaker({zh}:{zh:boolean}){
  const router=useRouter();
  const label=zh?"给自己编一套热身":"Build my own warm-up";
  return <div className="warm-up-maker">
    <ReaderPopover className="action-button" label={label} trigger={label} panelClassName="warm-up-maker__panel">
      <p className="warm-up-maker__question">{zh?"今天想练什么？":"What would you like today?"}</p>
      <div className="warm-up-maker__choices">
        {CHOICES.map(choice=><button key={choice.id} type="button" onClick={()=>router.push(`/flute-studio/exercises/warm-up?focus=${choice.id}&seed=${1+Math.floor(Math.random()*1e6)}`)}>
          <strong>{zh?choice.zh:choice.en}</strong><small>{zh?choice.zhLine:choice.line}</small>
        </button>)}
      </div>
    </ReaderPopover>
  </div>;
}
