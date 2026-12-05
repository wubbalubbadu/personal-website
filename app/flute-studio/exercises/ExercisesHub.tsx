"use client";
import {useEffect,useState} from "react";

import {PracticeIcon} from "../components/PracticeIcon";
import Link from "next/link";
import {exerciseCatalog,type ExerciseEntry} from "../../../content/exercise-catalog";
import {deleteSaved,useSavedExercises} from "../lib/savedExercises";
import {removeKeepingFocus} from "../lib/focusTrap";
import {canOpen,describeSaved,savedHref} from "./saved-kinds";
import {useLanguage} from "../i18n/LanguageContext";
import {musicLibrary,libraryShelf,hasTag,tagName} from "../../../content/music-library";
import MusicRow from "../MusicRow";
import WarmUpMaker from "./WarmUpMaker";
import TrickyPreview from "../tricky-bits/TrickyPreview";
import {DAILY_SAMPLE} from "../lib/dailySample";
import ScaleStudioPreview from "../ScaleStudioPreview";
import LongTonePreview from "../LongTonePreview";
import BreathingPreview from "../BreathingPreview";
import {barSpan,activeBits,useTrickyBits} from "../lib/trickyBits";
import "../tricky-bits/tricky-bits.css";
import "./exercises.css";

/**
 * The Exercises tab: every exercise you can open, as the same animated cards
 * the home page uses, plus the Scale Studio sets you saved.
 *
 * Deliberately not a searchable list. There are only a few exercises and
 * each is an interactive tool, so a card that shows the tool working says
 * more than a row, and search, filters and "coming soon" rows were more
 * page than content. Unbuilt exercises stay in the catalog (href: null) and
 * appear once they ship.
 */

// The home page's tint for each card, so the same exercise looks the same on both pages.
const cardTint:Record<string,string>={"scale-studio":"preview-card--scales","long-tones":"preview-card--tones","breathing-lab":"preview-card--breathing","melodies":"preview-card--melodies"};

function Preview({id,zh}:{id:string;zh:boolean}){
  switch(id){
    case "scale-studio": return <ScaleStudioPreview zh={zh} bar/>;
    case "long-tones": return <LongTonePreview zh={zh}/>;
    case "breathing-lab": return <BreathingPreview zh={zh}/>;
    // The first melody's opening, engraved like the Tricky bits tile.
    case "melodies": return <TrickyPreview {...DAILY_SAMPLE}/>;
    default: return null;
  }
}

/**
 * The exercise tiles: every built exercise from the catalog as a Practice tile, plus Tricky bits. Shared by the
 * Exercises tab and the Library (Nov 23: labs show there as these tiles, above the list of exercise books, not as
 * rows). `only` limits it to those catalog ids (what the Library's filter and search match); `tricky` adds the
 * Tricky bits tile.
 */
export function ExerciseTiles({label,only,tricky:withTricky=true}:{label:string;only?:string[];tricky?:boolean}){
  const {t,lang}=useLanguage(),zh=lang==="zh",bits=activeBits(useTrickyBits().bits);
  // Tricky bits tile: the newest bit you saved from a piece with a score, else two bars of the Bumble Bee.
  const library=[...musicLibrary,...libraryShelf];
  const newest=[...bits].sort((x,y)=>y.addedAt-x.addedAt).map(bit=>({bit,piece:library.find(entry=>entry.id===bit.pieceId)})).find(({piece})=>piece?.scorePath);
  const tricky=newest?{scorePath:newest.piece!.scorePath!,from:newest.bit.from,to:newest.bit.to,label:`${newest.piece!.title} ${barSpan(newest.bit.label,zh)}`}
    :{scorePath:"/music/nikolai-rimsky-korsakov-flight-of-the-bumble-bee/score.musicxml",from:3,to:4,label:"Flight of the Bumble Bee, bars 3 to 4"};
  const titleOf=(entry:ExerciseEntry)=>zh?entry.zhTitle:entry.title;
  const detailOf=(entry:ExerciseEntry)=>zh?entry.zhDetail:entry.detail;
  const available=exerciseCatalog.filter(entry=>entry.href&&(!only||only.includes(entry.id)));
  return <>
      <section className="home-preview preview-grid practice-tiles" aria-label={label}>
        {available.map(entry=>(
          <Link key={entry.id} href={entry.href!} className={`preview-card ${cardTint[entry.id]??""}`}>
            <div className="preview-card__stage">{/* Engraved music fills the stage itself, like Tricky bits; drawn demos sit in the fit box. */}{entry.id==="melodies"?<Preview id={entry.id} zh={zh}/>:<div className="practice-tile__fit"><Preview id={entry.id} zh={zh}/></div>}</div>
            <div className="preview-card__copy"><b>{titleOf(entry)}</b><small>{detailOf(entry)}</small></div>
          </Link>
        ))}
        {/* Tricky bits: the passages you saved from your pieces, to practise with a tally of repetitions. Not part of the
            exercise catalog (which also fills the Library), since it is your own bars rather than an exercise. */}
        {withTricky&&<Link href="/flute-studio/tricky-bits" className="preview-card preview-card--tricky">
          <div className="preview-card__stage" aria-hidden="true">
            {/* The passage itself, engraved like Your studio's card: your newest saved bit, or a sample before you have one. */}
            <TrickyPreview scorePath={tricky.scorePath} from={tricky.from} to={tricky.to} label={tricky.label}/>
          </div>
          <div className="preview-card__copy"><b>{t.trickyBits.title}</b>
            <small>{bits.length?(zh?`${bits.length} 个保存的段落`:`${bits.length} saved ${bits.length===1?"passage":"passages"}`):(zh?"把难的小节存下来，在这里反复练。":"Save hard bars from any piece and practise them here.")}</small></div>
        </Link>}
      </section>
  </>;
}

export default function ExercisesHub(){
  const {t,lang}=useLanguage(),zh=lang==="zh";
  // Your saved exercises (Scale Studio sets today). They live in this browser's storage, which the server render
  // cannot read, so everything under the title waits for them (`ready`): the list and Cookie's starter offer used to
  // appear a moment after the cards and push them down.
  const {items,ready}=useSavedExercises();
  const sets=items.filter(canOpen);
  // Trash asks once ("Tap again to delete"), like every other delete in the studio: a set can't be got back.
  const [armed,setArmed]=useState<string|null>(null);
  useEffect(()=>{if(!armed)return;const timer=window.setTimeout(()=>setArmed(null),3000);return()=>window.clearTimeout(timer)},[armed]);


  const books=libraryShelf.filter(item=>hasTag(item,"Exercise")&&!item.exercise).sort((a,b)=>a.title.localeCompare(b.title,undefined,{numeric:true}));
  return <main className="exercise-hub">
    <div className="exercise-hub__content">
      <header className="exercise-hub__header" data-tab-title><div><h1>{t.exercises.title}</h1></div></header>

      <div className="exercise-hub__body" data-ready={ready}>
      {/* No saved sets yet: Cookie suggests a first routine in their place. */}

      <ExerciseTiles label={t.exercises.title}/>

      {/* The printed exercise books (Taffanel, Reichert, Cookie's routine) under the labs, as Library rows (Nov 23). */}
      {books.length>0&&<section className="exercise-hub__section exercise-hub__books" aria-labelledby="exercise-hub-books">
        <h2 className="exercise-hub__subtitle" id="exercise-hub-books">{zh?"练习曲集":"Exercise books"}</h2>
        <div className="library-list">{/* No Exercise tag here (Dec 3): every row on this page is one. */}{books.map(item=><MusicRow key={item.id} item={{...item,tags:item.tags.filter(tag=>tag.toLowerCase()!=="exercise")}} tagLabel={tag=>tagName(tag,zh)}/>)}</div>
      </section>}
      {/* Your saved sets (Dec 2): under the exercise books, in the same row type, so the page reads tiles, then lists. */}
      {sets.length>0&&<section className="exercise-hub__section exercise-hub__section--saved" aria-labelledby="exercise-hub-sets">
        <h2 className="exercise-hub__subtitle" id="exercise-hub-sets">{t.exercises.savedSets}</h2>
        <div className="exercise-hub__list">
          {/* A saved set is already saved, so its control is "forget it",
              not a star. */}
          {sets.map(set=><article key={set.id} className="exercise-hub__row exercise-hub__row--available exercise-hub__row--tagged">
            <Link className="exercise-hub__row-main" href={savedHref(set)!}>
              <span className="exercise-hub__copy"><strong>{set.name}</strong><small>{describeSaved(set,zh)}</small></span>
            </Link>
            <button type="button" className={armed===set.id?"exercise-hub__remove is-armed":"exercise-hub__remove"}
              aria-label={armed===set.id?(zh?`再点一下删除${set.name}`:`Tap again to delete ${set.name}`):t.exercises.removeSet(set.name)}
              onClick={event=>{if(armed!==set.id){setArmed(set.id);return}const self=event.currentTarget;removeKeepingFocus(".exercise-hub__remove",self,()=>{deleteSaved(set.id);setArmed(null)})}}><PracticeIcon name="delete"/></button>
          </article>)}
        </div>
      </section>}

      {/* Build my own warm-up (Dec 3): one button at the end of the page, a bubble with one question. */}
      <WarmUpMaker zh={zh}/>
      </div>

    </div>
  </main>;
}
