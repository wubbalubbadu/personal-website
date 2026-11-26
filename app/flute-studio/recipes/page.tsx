"use client";
import Link from "next/link";
import {useEffect,useRef,useState} from "react";
import {useSearchParams} from "next/navigation";
import DetailHeader from "../components/DetailHeader";
import {ExerciseBook} from "../components/ExerciseBook";
import {useLanguage} from "../i18n/LanguageContext";
import {GLOSSARY,HANDOUTS,RECIPES,RECIPE_TOOLS,RECIPE_SHELVES,type Recipe} from "../../../content/flute-recipes";
import {INBOX_ID,saveRecipeNote,useRecipeNotes} from "../lib/recipeNotes";
import {appendLines,takeLines} from "../lib/noteLines";
import {ChevronIcon} from "../components/HeaderIcons";
import "../exercises/exercises.css";
import "../music/library.css";
import "../tools-panel.css";
import "./recipes.css";

/**
 * Recipe book (Nov 25): her lesson notes, sorted by what you want to play ("if I want to play low notes, what do I
 * do"). The contents are an Exercise book per shelf, with a search that finds single tips across every recipe. A
 * recipe opens as ?r=id: the core recipe first in a tile (what to try first), then the rest grouped, then what to
 * practise and what to check. Handouts she photographed are their own section, and the Glossary explains her cues.
 * Content lives in content/flute-recipes.ts.
 */
const home="/flute-studio/recipes";
const bookId="recipes";

/**
 * Each typed word as a pattern that matches from the start of a word, so "low" finds "lower" but not "blow" or
 * "hollow". Chinese has no spaces between words, so a word with any non-Latin letter matches anywhere.
 */
function wordPatterns(query:string){
  return query.toLowerCase().split(/\s+/).filter(Boolean).map(word=>{
    const escaped=word.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
    return /^[a-z0-9#♯♭-]+$/.test(word)?`(?<![a-z])${escaped}`:escaped;
  });
}

type Hit={recipe:Recipe|null;where:string;text:string;href:string};
/** Every line that contains all the words typed, with where it came from. */
function search(query:string,notes:Record<string,{text:string}>,zh=false):Hit[]{
  const patterns=wordPatterns(query);
  if(!patterns.length)return [];
  const match=(text:string)=>patterns.every(p=>new RegExp(p,"i").test(text));
  const hits:Hit[]=[];
  for(const recipe of RECIPES){
    const href=`${home}?r=${recipe.id}`;
    // A recipe whose name matches comes first, as itself.
    const title=zh?recipe.zh:recipe.title;
    if(match(recipe.title)||match(recipe.zh))hits.push({recipe,where:title,text:recipe.when,href});
    // Matched on the English heading (the notes are in English); labelled like the recipe page's own headings.
    const lines:[string,string,string[]][]=[["The recipe","配方",recipe.core],...recipe.groups.map(g=>[g.heading,g.heading,g.items] as [string,string,string[]]),["Practise","练习",recipe.practice??[]],["If it isn't working","还是不行的话",recipe.fixes??[]]];
    for(const [heading,label,items] of lines)for(const text of items)if(match(text)||match(heading))hits.push({recipe,where:`${title} · ${zh?label:heading}`,text,href});
  }
  // Your own notes, a line at a time, under the recipe they belong to (or Not sorted yet).
  for(const [id,note] of Object.entries(notes)){
    const owner=RECIPES.find(r=>r.id===id);
    if(!owner&&id!==INBOX_ID)continue;
    for(const text of note.text.split("\n").map(line=>line.trim()).filter(Boolean))if(match(text))
      hits.push({recipe:owner??null,where:zh?`${owner?owner.zh:"还没整理的笔记"} · 我的笔记`:`${owner?owner.title:"Not sorted yet"} · My notes`,text,href:owner?`${home}?r=${id}`:home});
  }
  for(const g of GLOSSARY)if(match(g.cue)||match(g.means))hits.push({recipe:null,where:zh?"我的口诀":"My cues",text:`${g.cue}: ${g.means}`,href:`${home}?r=glossary`});
  for(const h of HANDOUTS)for(const group of h.groups)for(const text of group.items)if(match(text)||match(group.heading))hits.push({recipe:null,where:`${h.title} · ${group.heading}`,text,href:`${home}?r=${h.id}`});
  return hits.slice(0,60);
}

/** The hit's text with each typed word marked, so you can see why it matched. */
function Marked({text,query}:{text:string;query:string}){
  const patterns=wordPatterns(query);
  if(!patterns.length)return <>{text}</>;
  const parts=text.split(new RegExp(`(${patterns.join("|")})`,"gi"));
  return <>{parts.map((part,i)=>i%2?<mark key={i}>{part}</mark>:part)}</>;
}

function List({items,ordered=false}:{items:string[];ordered?:boolean}){
  const Tag=ordered?"ol":"ul";
  return <Tag className={ordered?"recipe-core__list":"recipe-list"}>{items.map(item=><li key={item}>{item}</li>)}</Tag>;
}

/**
 * The cues from My cues that this recipe uses, so their meaning is on the same page. A cue is found by its name
 * ("Wasabi", "Roll out") or the words in its brackets (打羽毛球), anywhere in the recipe's text.
 */
function cuesIn(recipe:Recipe){
  const text=[recipe.when,...recipe.core,...recipe.groups.flatMap(g=>g.items),...(recipe.practice??[]),...(recipe.fixes??[])].join(" ").toLowerCase();
  return GLOSSARY.filter(g=>{
    const [name,aside]=g.cue.split(/ \(|\)/);
    // A bracket is a translation; only a Chinese one is worth searching for (English ones are descriptions).
    return [name,...(aside&&!/[a-z]/i.test(aside)?[aside]:[])].some(term=>text.includes(term.toLowerCase()));
  });
}

/**
 * Your own notes, under what I wrote (Nov 25). Saved as you type. Uncontrolled: it starts from what is stored and
 * then the field is the truth, so typing never waits on storage. Empty, it is just a soft field with a hint.
 */
function MyNote({id,heading,hint,zh,sortable=false}:{id:string;heading:string;hint:string;zh:boolean;sortable?:boolean}){
  const notes=useRecipeNotes();
  const field=useRef<HTMLTextAreaElement>(null);
  const [failed,setFailed]=useState(false);
  const [moved,setMoved]=useState<{title:string;id:string}|null>(null);
  // A newer note from another tab (or a line moved in from Not sorted yet there) shows here (Nov 26), so typing here
  // doesn't save the old text over it. Left alone while you are typing in this box.
  const saved=notes?.[id]?.text??"";
  // Never while a save is failing: then the box holds the only copy of what you typed.
  useEffect(()=>{const box=field.current;if(box&&!failed&&document.activeElement!==box&&box.value!==saved)box.value=saved},[saved,failed]);
  if(!notes)return null;
  // Not sorted yet: the line you are on (or the lines you selected) goes to the end of that recipe's My notes.
  function moveTo(recipeId:string){
    const box=field.current,recipe=RECIPES.find(r=>r.id===recipeId);
    if(!box||!recipe)return;
    const {taken,rest}=takeLines(box.value,box.selectionStart,box.selectionEnd);
    if(!taken)return;
    const ok=saveRecipeNote(recipeId,appendLines(notes?.[recipeId]?.text??"",taken))&&saveRecipeNote(id,rest);
    if(!ok){setFailed(true);return}
    box.value=rest;
    setMoved({title:zh?recipe.zh:recipe.title,id:recipe.id});
  }
  return <section className="recipe-section recipe-note">
    <h2>{heading}</h2>
    <textarea ref={field} key={id} className="recipe-note__field" defaultValue={notes[id]?.text??""} placeholder={hint} aria-label={heading}
      onChange={event=>{setMoved(null);setFailed(!saveRecipeNote(id,event.target.value))}}/>
    {sortable&&<div className="recipe-note__sort">
      <span className="tp-meter-select recipe-note__move">
        <select className="tp-chip" value="" disabled={!notes[id]?.text} aria-label={zh?"把这一行移到配方":"Move this line to a recipe"} onChange={event=>moveTo(event.target.value)}>
          <option value="" disabled>{zh?"把这一行移到…":"Move this line to\u2026"}</option>
          {RECIPE_SHELVES.map(shelf=><optgroup key={shelf.id} label={zh?shelf.zh:shelf.title}>
            {shelf.recipes.map(r=><option key={r.id} value={r.id}>{zh?r.zh:r.title}</option>)}
          </optgroup>)}
        </select>
        <ChevronIcon/>
      </span>
      {moved&&<span role="status">{zh?"已移到 ":"Moved to "}<Link href={`${home}?r=${moved.id}`}>{moved.title}</Link></span>}
    </div>}
    {failed&&<p className="recipe-note__error" role="alert">{zh?"这台设备存不了。先把笔记复制到别的地方。":"Could not save on this device. Copy your note somewhere safe."}</p>}
  </section>;
}

function RecipePage({recipe,zh}:{recipe:Recipe;zh:boolean}){
  const index=RECIPES.indexOf(recipe),next=RECIPES[index+1],tools=RECIPE_TOOLS[recipe.id]??[],cues=cuesIn(recipe);
  return <main className="exercise-hub recipe-page"><div className="exercise-hub__content">
    <DetailHeader backHref={home} backLabel={zh?"配方本":"Recipe book"} title={zh?recipe.zh:recipe.title} meta={recipe.when}/>
    {/* The one thing to read first: a tile, like the key card in a squint test. */}
    <section className="recipe-core" aria-label={zh?"配方":"The recipe"}>
      <h2>{zh?"配方":"The recipe"}</h2>
      <List items={recipe.core} ordered/>
    </section>
    {recipe.groups.length>0&&<div className="recipe-groups">
      {recipe.groups.map(group=><section key={group.heading}><h2>{group.heading}</h2><List items={group.items}/></section>)}
    </div>}
    {recipe.practice?.length||tools.length?<section className="recipe-section"><h2>{zh?"练习":"Practise"}</h2>
      {recipe.practice?.length?<List items={recipe.practice}/>:null}
      {/* Where to do it in the studio: plain text links, like Next. */}
      {tools.length>0&&<p className="recipe-tools"><span>{zh?"在工作室里练：":"In the studio:"}</span>{tools.map(tool=><Link key={tool.href} href={tool.href}>{zh?tool.zh:tool.label}</Link>)}</p>}
    </section>:null}
    {recipe.fixes?.length?<section className="recipe-section"><h2>{zh?"还是不行的话":"If it isn't working"}</h2><List items={recipe.fixes}/></section>:null}
    <MyNote id={recipe.id} heading={zh?"我的笔记":"My notes"} hint={zh?"上课学到的新东西，写在这里。":"Anything new from a lesson goes here."} zh={zh}/>
    {cues.length>0&&<section className="recipe-section"><h2>{zh?"这里用到的口诀":"Cues on this page"}</h2>
      <dl className="recipe-glossary recipe-glossary--inline">{cues.map(g=><div key={g.cue}><dt>{g.cue}</dt><dd>{g.means}</dd></div>)}</dl>
    </section>}
    {next&&<Link className="recipe-next" href={`${home}?r=${next.id}`}>{zh?"下一个：":"Next: "}{zh?next.zh:next.title}</Link>}
  </div></main>;
}

function HandoutPage({id,zh}:{id:string;zh:boolean}){
  const handout=HANDOUTS.find(h=>h.id===id)!;
  return <main className="exercise-hub recipe-page"><div className="exercise-hub__content">
    <DetailHeader backHref={home} backLabel={zh?"配方本":"Recipe book"} title={zh?handout.zh:handout.title} meta={handout.source}/>
    <div className="recipe-groups recipe-groups--wide">
      {handout.groups.map(group=><section key={group.heading}><h2>{group.heading}</h2><List items={group.items}/></section>)}
    </div>
  </div></main>;
}

function GlossaryPage({zh}:{zh:boolean}){
  return <main className="exercise-hub recipe-page"><div className="exercise-hub__content">
    <DetailHeader backHref={home} backLabel={zh?"配方本":"Recipe book"} title={zh?"我的口诀":"My cues"} meta={zh?"笔记里那些画面是什么意思。":"What the pictures in my notes mean."}/>
    <dl className="recipe-glossary">{GLOSSARY.map(g=><div key={g.cue}><dt>{g.cue}</dt><dd>{g.means}</dd></div>)}</dl>
  </div></main>;
}

export default function RecipeBook(){
  const params=useSearchParams(),{lang}=useLanguage(),zh=lang==="zh";
  const [query,setQuery]=useState("");
  const notes=useRecipeNotes();
  const open=params.get("r");
  const recipe=RECIPES.find(r=>r.id===open);
  if(recipe)return <RecipePage key={recipe.id} recipe={recipe} zh={zh}/>;
  if(open==="glossary")return <GlossaryPage zh={zh}/>;
  if(open&&HANDOUTS.some(h=>h.id===open))return <HandoutPage id={open} zh={zh}/>;
  const hits=search(query,notes??{},zh);
  let number=0;
  return <main className="exercise-hub recipe-book"><div className="exercise-hub__content">
    <DetailHeader backHref="/flute-studio/resources" backLabel={zh?"学习":"Learn"} title={zh?"配方本":"Recipe book"}
      meta={zh?"我上课记下的笔记。想吹好什么，就打开哪一页，先试最上面那几条。":"Everything I've written down in lessons. Open what you want to play better and try the top few first."}/>
    <div className="library-content recipe-search">
      <label className="library-find"><svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true"><circle cx="9" cy="9" r="5.5"/><path d="m13.2 13.2 3.3 3.3"/></svg><span className="sr-only">{zh?"搜索笔记":"Search the notes"}</span><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={zh?"比如：低音、tongue、taper":"Try: low, tongue, taper"}/></label>
    </div>
    {query.trim()
      ?<section className="recipe-hits" aria-label={zh?"搜索结果":"Results"}>
        {hits.length?hits.map((hit,i)=><Link key={i} href={hit.href} className="recipe-hit"><small>{hit.where}</small><span><Marked text={hit.text} query={query}/></span></Link>)
          :<p className="recipe-empty">{zh?"没有找到。换个词试试。":"Nothing yet. Try another word."}</p>}
      </section>
      :<>
        <MyNote id={INBOX_ID} heading={zh?"还没整理的笔记":"Not sorted yet"} hint={zh?"刚上完课？先写在这里，之后再放进对应的配方。":"Just had a lesson? Jot it here and sort it into a recipe later."} zh={zh} sortable/>
        {RECIPE_SHELVES.map(shelf=><section key={shelf.id} className="recipe-shelf">
          <h2 className="exercise-hub__subtitle">{zh?shelf.zh:shelf.title}</h2>
          <ExerciseBook bookId={bookId} doneTicks={false} lastOpened={false} label={zh?shelf.zh:shelf.title} zh={zh}
            items={shelf.recipes.map(r=>({number:++number,href:`${home}?r=${r.id}`,title:zh?r.zh:r.title,detail:r.when}))}/>
        </section>)}
        <section className="recipe-shelf">
          <h2 className="exercise-hub__subtitle">{zh?"讲义和口诀":"Handouts and cues"}</h2>
          <ExerciseBook bookId={bookId} doneTicks={false} lastOpened={false} label={zh?"讲义和口诀":"Handouts and cues"} zh={zh}
            items={[...HANDOUTS.map(h=>({number:++number,href:`${home}?r=${h.id}`,title:zh?h.zh:h.title,detail:h.source})),
              {number:++number,href:`${home}?r=glossary`,title:zh?"我的口诀":"My cues",detail:zh?"Wasabi、睡觉的人、铅笔贴……是什么意思":"What wasabi, 睡觉的人, 铅笔贴 and the rest mean"}]}/>
        </section>
      </>}
  </div></main>;
}
