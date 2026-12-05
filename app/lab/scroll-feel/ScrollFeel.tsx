"use client";

import {useEffect,useLayoutEffect,useRef,useState} from "react";

/**
 * Scroll feel study (Dec 4): one My Studio-like page, three ways it can move. Meant to be tried on a real iPad and a
 * laptop trackpad, because the browser pane can't judge feel.
 *
 * A Still   what the studio does today: plain native scrolling, nothing animates.
 * B Rise    content eases in (fade + 14px rise) as it scrolls into view, rows a beat apart.
 * C Glide   the scroll itself: mouse wheel smoothed into a glide (touch and trackpads keep their own momentum), the
 *           big title folds into a small bar like iOS, and the top tile drifts a little slower than the page.
 */

type Mode="still"|"rise"|"glide";
const MODES:{id:Mode;name:string;line:string}[]=[
  {id:"still",name:"Still",line:"Today: plain scrolling, nothing moves on its own."},
  {id:"rise",name:"Rise",line:"Each group eases up into place as it scrolls into view."},
  {id:"glide",name:"Glide",line:"A mouse wheel glides, the title folds into a small bar, the top tile drifts."},
];

const WORKING=[["Sicilienne, Op. 78","Fauré","Tricky bits"],["Syrinx","Debussy","Audition"],["Dance of the Blessed Spirits","Gluck","Melody"],["Le Cygne","Saint-Saëns","Melody"]];
const WANT=[["Sonata in E minor, BWV 1034","Bach","Baroque"],["Pavane","Fauré","Melody"],["Fantaisie, Op. 79","Fauré","Audition"]];
const RECENT=[["Köhler Op. 33, No. 4","Köhler","Etude"],["Taffanel No. 4","Taffanel & Gaubert","Daily"],["Aquarium","Saint-Saëns","Melody"],["Minuet in G major","Petzold","Beginner"],["Ode to Joy","Beethoven","Beginner"]];
const TRICKY=[["Syrinx","bars 9 to 12","var(--sf-lilac)"],["Sicilienne","bars 30 to 33","var(--sf-sand)"],["Köhler No. 4","bars 1 to 4","var(--sf-green)"]];

export default function ScrollFeel(){
  const [mode,setMode]=useState<Mode>("still");
  const root=useRef<HTMLDivElement>(null);

  // Every switch starts at the top, with Rise's groups hidden again, so each style is felt from the same place.
  useLayoutEffect(()=>{root.current?.scrollTo(0,0);root.current?.querySelectorAll(".is-in").forEach(node=>node.classList.remove("is-in"))},[mode]);

  // B Rise: each group (and each row in it, a beat apart) comes in once, the first time it is 10% on screen.
  useEffect(()=>{
    if(mode!=="rise"||!root.current)return;
    const observer=new IntersectionObserver(entries=>{for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add("is-in");observer.unobserve(entry.target)}},{threshold:.1,rootMargin:"0px 0px -6% 0px"});
    root.current.querySelectorAll("[data-reveal]").forEach(node=>observer.observe(node));
    return()=>observer.disconnect();
  },[mode]);

  // C Glide: the title fold and tile drift follow the scroll (one CSS variable, written once a frame).
  useEffect(()=>{
    if(mode!=="glide")return;
    const box=root.current;if(!box)return;
    let frame=0;
    const paint=()=>{frame=0;const y=box.scrollTop;box.style.setProperty("--sf-fold",String(Math.min(1,y/90)));box.style.setProperty("--sf-drift",`${Math.min(y,400)*.18}px`)};
    const onScroll=()=>{if(!frame)frame=requestAnimationFrame(paint)};
    paint();box.addEventListener("scroll",onScroll,{passive:true});
    return()=>{box.removeEventListener("scroll",onScroll);cancelAnimationFrame(frame);box.style.removeProperty("--sf-fold");box.style.removeProperty("--sf-drift")};
  },[mode]);

  // C Glide: a mouse wheel's notches become one eased glide. Trackpads (small, fractional deltas) and touch already
  // have momentum of their own, and smoothing them again feels laggy, so they are left alone.
  useEffect(()=>{
    const box=root.current;
    if(mode!=="glide"||!box||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
    // Its own position, not scrollTop read back: scrollTop snaps to half pixels, so the last tiny step rounded back
    // up and the glide never ended, pulling against every other scroll.
    let target=box.scrollTop,current=target,frame=0;
    const step=()=>{
      // Something else moved the page (a finger, the scrollbar, a trackpad): let it have the scroll.
      if(Math.abs(box.scrollTop-current)>2){frame=0;return}
      current+=(target-current)*.14;
      if(Math.abs(target-current)<.5){box.scrollTo(0,target);frame=0;return}
      box.scrollTo(0,current);frame=requestAnimationFrame(step);
    };
    const onWheel=(e:WheelEvent)=>{
      const notch=e.deltaMode===1||(Math.abs(e.deltaY)>=50&&Number.isInteger(e.deltaY));
      if(!notch||e.ctrlKey)return;
      e.preventDefault();
      if(!frame)target=current=box.scrollTop;
      target=Math.max(0,Math.min(box.scrollHeight-box.clientHeight,target+e.deltaY*(e.deltaMode===1?40:1)));
      if(!frame)frame=requestAnimationFrame(step);
    };
    box.addEventListener("wheel",onWheel,{passive:false});
    return()=>{box.removeEventListener("wheel",onWheel);cancelAnimationFrame(frame)};
  },[mode]);

  const rows=(items:string[][])=>items.map(([title,who,tag],i)=><li key={title} className="sf-row" data-reveal style={{"--i":i} as React.CSSProperties}>
    <span className="sf-cover" aria-hidden="true"/>
    <span className="sf-row__text"><b>{title}</b><small>{who}</small></span>
    <span className="sf-tag">{tag}</span>
  </li>);

  return <div ref={root} className={`sf sf--${mode}`}>
    <div className="sf-bar" aria-hidden={mode!=="glide"}><span>My Studio</span></div>
    <main className="sf-page">
      <h1 className="sf-title">My Studio</h1>
      <section className="sf-today" data-reveal>
        <div><small>Today</small><b>12 min of 20</b><span className="sf-meter"><i style={{width:"60%"}}/></span></div>
        <button type="button">Start routine</button>
      </section>
      <section className="sf-stats" data-reveal>
        {[["12m","today"],["1h 40m","this week"],["4","day streak"],["55%","in tune"]].map(([n,l],i)=><div key={l} data-reveal style={{"--i":i} as React.CSSProperties}><b>{n}</b><small>{l}</small></div>)}
      </section>
      <div className="sf-lists">
        <section><h2 data-reveal>Working on</h2><ul>{rows(WORKING)}</ul></section>
        <section><h2 data-reveal>Want to learn</h2><ul>{rows(WANT)}</ul></section>
      </div>
      <section><h2 data-reveal>Tricky bits</h2>
        <div className="sf-tiles">{TRICKY.map(([t,b,c],i)=><div key={t} className="sf-tile" data-reveal style={{"--i":i,background:c} as React.CSSProperties}><b>{t}</b><small>{b}</small><svg viewBox="0 0 120 34" aria-hidden="true">{[6,12,18,24,30].map(y=><line key={y} x1="0" x2="120" y1={y} y2={y}/>)}{[14,32,50,68,86,104].map((x,k)=><ellipse key={x} cx={x} cy={[24,18,15,21,12,18][k]} rx="4.2" ry="3.2"/>)}</svg></div>)}</div>
      </section>
      <section><h2 data-reveal>Recently opened</h2><ul>{rows(RECENT)}</ul></section>
      <section className="sf-month" data-reveal><h2>December</h2>
        <div className="sf-cal">{Array.from({length:31},(_,d)=><span key={d} data-level={[0,1,2,0,3,1,0,2,2,1,0,0,3,2,1,0,1,2,3,0,0,1,1,2,0,3,2,1,0,1,2][d]}>{d+1}</span>)}</div>
      </section>
      <section><h2 data-reveal>Pitch tendencies</h2><div className="sf-heat" data-reveal>{Array.from({length:24},(_,i)=><span key={i} style={{opacity:.25+((i*7)%10)/14}}/>)}</div></section>
    </main>
    <nav className="sf-switch" aria-label="Scroll style">
      <div role="group">{MODES.map(m=><button key={m.id} type="button" aria-pressed={mode===m.id} onClick={()=>setMode(m.id)}>{m.name}</button>)}</div>
      <p>{MODES.find(m=>m.id===mode)!.line}</p>
    </nav>
  </div>;
}
