"use client";

import Link from "next/link";
import {useSyncExternalStore} from "react";
import melodies from "../../content/melodies.json";
import {composerName,musicLibrary,pieceAbout,pieceTitle} from "../../content/music-library";
import TrickyPreview from "./tricky-bits/TrickyPreview";

/**
 * Beside Browse music on Home: two short lines instead of more tiles, so the row has some variety.
 * Warm-up of the day is one Daily exercises melody, its opening drawn in the written key, and opens that exercise.
 * Tune of the day is one singing classical piece from the Library, with its note, and opens the piece.
 * (Dec 4: Composer of the day opened the Library timeline, which felt like a detour; it became Tune of the day.)
 * Both change at local midnight and are picked on the device (the page is built ahead of time, so the server's date
 * would be the build's).
 */

/** Tunes of the day, picked by hand: lyrical pieces you would happily play through on any day. Showpieces like
 * Flight of the Bumblebee and the Badinerie are left out on purpose. Add a Library id here to add it to the round. */
const TUNES=[
  "christoph-willibald-gluck-dance-of-the-blessed-spirits",
  "camille-saint-saens-le-cygne",
  "faure-pavane",
  "claude-debussy-the-girl-with-the-flaxen-hair",
  "camille-saint-saens-aquarium",
  "claude-debussy-syrinx",
  "christian-petzold-minuet-in-g-major",
  "beethoven-ode-to-joy",
];
const tunes=TUNES.map(id=>musicLibrary.find(item=>item.id===id)).filter((item):item is NonNullable<typeof item>=>!!item?.viewerPath);

const noSubscribe=()=>()=>{};
const dayNumber=()=>{const now=new Date();return Math.floor((now.getTime()-now.getTimezoneOffset()*60000)/86400000)};

export default function HomeToday({zh}:{zh:boolean}){
  // null in the server render and during hydration, then the device's own day: the lines keep their room meanwhile
  // (visibility only), so nothing below jumps.
  const day=useSyncExternalStore(noSubscribe,dayNumber,()=>null);
  const d=day??0;
  const warmUp=melodies[d%melodies.length];
  // A different stride from the warm-up's, so the same two don't always come round together.
  const tune=tunes[(d*3+1)%tunes.length];
  // Only the note's first sentence (Dec 4): a clamped note ended in "…" mid-word, which read as broken.
  const about=pieceAbout(tune,zh)?.match(/^.+?[.!?。！？](?=\s|$)/)?.[0]??pieceAbout(tune,zh);
  return <div className="home-today" data-ready={day!==null||undefined}>
    <Link className="home-today__row home-today__row--tune" href={`/flute-studio/exercises/daily?melody=${warmUp.id}`}>
      <span className="home-today__text">
        <small>{zh?"今日热身":"Warm-up of the day"}</small>
        <b>{warmUp.title}<span><i className="home-today__dot"> · </i>{composerName(warmUp.composer,zh)}</span></b>
      </span>
      {day!==null&&<span className="home-today__music" aria-hidden="true"><TrickyPreview key={warmUp.id} scorePath={warmUp.scorePath} from={1} to={3} label={`${warmUp.title}, ${warmUp.composer}`}/></span>}
    </Link>
    <Link className="home-today__row" href={tune.viewerPath!}>
      <span className="home-today__text">
        <small>{zh?"今日乐曲":"Tune of the day"}</small>
        <b>{pieceTitle(tune,zh)}<span> · {composerName(tune.composer,zh)}</span></b>
        {about&&<em>{about}</em>}
      </span>
    </Link>
  </div>;
}
