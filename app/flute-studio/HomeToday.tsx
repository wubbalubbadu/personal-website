"use client";

import Link from "next/link";
import {useSyncExternalStore} from "react";
import melodies from "../../content/melodies.json";
import composers from "../../content/composers.json";
import {composerName} from "../../content/music-library";
import TrickyPreview from "./tricky-bits/TrickyPreview";

/**
 * Beside Browse music on Home (Dec 2): two short lines instead of more tiles, so the row has some variety.
 * Tune of the day is one Daily exercises melody, its opening drawn in the written key, and opens that exercise.
 * Composer of the day is one composer card's line and opens the Library's timeline. Both change at local midnight
 * and are picked on the device (the page is built ahead of time, so the server's date would be the build's).
 */
type Composer={born?:number;died?:number;nationality?:string;bio?:string;zhBio?:string};

const noSubscribe=()=>()=>{};
const dayNumber=()=>{const now=new Date();return Math.floor((now.getTime()-now.getTimezoneOffset()*60000)/86400000)};

export default function HomeToday({zh}:{zh:boolean}){
  // null in the server render and during hydration, then the device's own day: the lines keep their room meanwhile
  // (visibility only), so nothing below jumps.
  const day=useSyncExternalStore(noSubscribe,dayNumber,()=>null);
  const d=day??0;
  const tune=melodies[d%melodies.length];
  const names=Object.keys(composers).sort();
  // A different stride from the tune's, so the same tune and composer don't always come round together.
  const name=names[(d*7+3)%names.length],who=(composers as Record<string,Composer>)[name];
  const life=who.born?(who.died?`${who.born} ${zh?"至":"to"} ${who.died}`:`${zh?"生于":"born"} ${who.born}`):"";
  return <div className="home-today" data-ready={day!==null||undefined}>
    <Link className="home-today__row home-today__row--tune" href={`/flute-studio/exercises/daily?melody=${tune.id}`}>
      <span className="home-today__text">
        <small>{zh?"今日旋律":"Tune of the day"}</small>
        <b>{tune.title}<span> · {composerName(tune.composer,zh)}</span></b>
      </span>
      {day!==null&&<span className="home-today__music" aria-hidden="true"><TrickyPreview key={tune.id} scorePath={tune.scorePath} from={1} to={3} label={`${tune.title}, ${tune.composer}`}/></span>}
    </Link>
    <Link className="home-today__row" href="/flute-studio/music?view=timeline">
      <span className="home-today__text">
        <small>{zh?"今日作曲家":"Composer of the day"}</small>
        <b>{composerName(name,zh)}{life&&<span> · {life}</span>}</b>
        {(zh?who.zhBio:who.bio)&&<em>{zh?who.zhBio:who.bio}</em>}
      </span>
    </Link>
  </div>;
}
