/**
 * Tempo and expression words ("Allegro.", "a tempo.", "Piu vivo.") as OSMD
 * draws them, tidied for every score. (Their bold or italic style is the
 * theory layer's job: scoreTheory.directionStyle.)
 *
 * - Words are placed just above the staff, where a slur or a tall stem can
 *   already be. A word that would touch or crowd one is lifted until it clears
 *   it with a little air, never far (a long way up would detach it from the music).
 * - Words also clear each other: OSMD can stack a tempo word on an expression
 *   word ("Allegro moderato." over "dolce." in Köhler No. 1). Words are placed
 *   from the staff upward, and each placed word becomes an obstacle for the
 *   ones above it.
 *
 * Runs on the SVG after every engraving; words already seen are skipped.
 */
const MARGIN=6,MAX_LIFT=34,STEP=3;

type Box={left:number;right:number;top:number;bottom:number};
const sizeOf=(text:SVGTextElement)=>Number(text.getAttribute("font-size")?.replace("px",""))||0;

/** A direction word: a few letters in the size VexFlow uses for them (before the app has styled them, so not by weight). Not a number, a dynamic or a metronome mark; a title or composer line sits clear of everything, so it is never moved. */
function isWord(text:SVGTextElement){
  const content=text.textContent?.trim()??"";
  if(content.length<2||/^[\d.\s]+$/.test(content)||/[♩♪♫=]/.test(content)||/^[pmfsz]{1,4}\.?$/.test(content))return false;
  const size=sizeOf(text);
  return size>=14&&size<=26;
}

export function refineDirectionWords(root:Element){
  root.querySelectorAll<SVGSVGElement>("svg").forEach(svg=>{
    const words=[...svg.querySelectorAll<SVGTextElement>("text")].filter(text=>text.dataset.refined===undefined&&isWord(text));
    if(!words.length)return;
    const box=(element:SVGGraphicsElement):Box=>{const b=element.getBBox();return {left:b.x,right:b.x+b.width,top:b.y,bottom:b.y+b.height}};

    const measured=words.map(text=>({text,box:box(text),size:sizeOf(text)}));

    // What a word must stay clear of, as small boxes: stems, noteheads, and the outlines of slurs and beams.
    const solids:Box[]=[];
    const add=(left:number,right:number,top:number,bottom:number)=>solids.push({left,right,top,bottom});
    // Only parts near a new word can matter: the word's own span and the room it may be lifted through. Checking
    // every part's box first and sampling only the nearby curves keeps this cheap on a long score drawn bit by bit
    // (Nov 23: sampling every slur in Taffanel No. 4 took ~0.5 s per pass and froze the page while it drew).
    const reach=measured.map(({box:b})=>({left:b.left-4,right:b.right+4,top:b.top-MAX_LIFT-MARGIN,bottom:b.bottom+MARGIN}));
    const near=(b:Box)=>reach.some(r=>b.right>r.left&&b.left<r.right&&b.bottom>r.top&&b.top<r.bottom);
    svg.querySelectorAll<SVGGraphicsElement>("path.vf-stem,.vf-notehead").forEach(part=>{const b=box(part);if(near(b))solids.push(b)});
    svg.querySelectorAll<SVGPathElement>("g.vf-curve > path,.vf-beam path").forEach(path=>{
      if(!near(box(path)))return;
      let length=0;try{length=path.getTotalLength()}catch{return}
      for(let at=0;at<=length;at+=Math.max(2.5,length/120)){const point=path.getPointAtLength(at);add(point.x-1.5,point.x+1.5,point.y-1.5,point.y+1.5)}
    });

    // Nearest the staff first, so a word above is lifted clear of the one below.
    measured.sort((a,b)=>b.box.bottom-a.box.bottom);
    // OSMD can draw the same word twice in the same spot; the copy moves with its twin instead of being pushed off it.
    const placed=new Map<string,number>();
    for(const {text,box:area} of measured){
      text.dataset.refined="";
      const key=`${text.textContent}|${Math.round(area.left)}|${Math.round(area.top)}`;
      const twin=placed.get(key);
      if(twin!==undefined){if(twin>0)text.setAttribute("y",String((Number(text.getAttribute("y"))||0)-twin));continue}
      let lift=0;
      for(let tries=0;tries<12&&lift<MAX_LIFT;tries++){
        const top=area.top-lift,bottom=area.bottom-lift;
        // Anything under the word that reaches into its margin (not things already above it).
        const hit=solids.some(solid=>solid.right>area.left-2&&solid.left<area.right+2&&solid.bottom>top&&solid.top<bottom+MARGIN);
        if(!hit)break;
        lift+=STEP;
      }
      lift=Math.min(lift,MAX_LIFT);
      if(lift>0)text.setAttribute("y",String((Number(text.getAttribute("y"))||0)-lift));
      placed.set(key,lift);
      solids.push({left:area.left,right:area.right,top:area.top-lift,bottom:area.bottom-lift});
    }
  });
}
