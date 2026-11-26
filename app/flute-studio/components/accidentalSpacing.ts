/**
 * ♭ and ♯ in score text ("D♭ Major", "F♯ minor") as the screen draws them (Nov 25).
 *
 * The score's text font (Times New Roman) has no ♭ or ♯, so the browser borrows one from a symbol font whose glyph
 * is a full em wide with the mark in the middle: "D♭ Major" read as "D ♭ Major". How wide depends on the device's
 * fallback font, so the empty space is measured where the text is drawn and taken back, leaving a little air.
 * Screen only: the PDF spells accidentals as letters (plainAccidentals in ScoreViewer).
 */
const ACCIDENTAL=/[♭♯♮𝄫𝄪]/u;
/** Space kept either side of the mark, in ems. */
const AIR=.04;

/**
 * How far to pull the mark left and the text after it back, in px, from the glyph's measured empty space on each
 * side. Nothing when the font already sets it snugly, so a device with a proper ♭ is left alone.
 */
export function accidentalShifts(leftGap:number,rightGap:number,size:number){
  const air=AIR*size,before=Math.max(0,leftGap-air),after=Math.max(0,rightGap-air);
  return before+after<.1*size?{before:0,after:0}:{before,after};
}

let canvas:CanvasRenderingContext2D|null|undefined;
function gaps(glyph:string,font:string){
  canvas??=typeof document==="undefined"?null:document.createElement("canvas").getContext("2d");
  if(!canvas)return null;
  canvas.font=font;
  const m=canvas.measureText(glyph);
  // actualBoundingBoxLeft is how far the ink reaches LEFT of the pen, so a mark that starts to the right is negative.
  return {left:Math.max(0,-m.actualBoundingBoxLeft),right:Math.max(0,m.width-m.actualBoundingBoxRight)};
}

export function tightenAccidentals(root:Element){
  root.querySelectorAll<SVGTextElement>("svg text").forEach(text=>{
    if(text.dataset.accidentals!==undefined)return;
    text.dataset.accidentals="";
    const content=text.textContent??"";
    if(!ACCIDENTAL.test(content)||text.children.length)return;
    const style=getComputedStyle(text),size=parseFloat(style.fontSize)||0;
    if(!size)return;
    const font=`${style.fontStyle} ${style.fontWeight} ${size}px ${style.fontFamily}`;
    const parts=[...content].reduce<string[]>((list,char)=>{
      if(ACCIDENTAL.test(char)||!list.length||ACCIDENTAL.test(list[list.length-1]))list.push(char);else list[list.length-1]+=char;
      return list;
    },[]);
    let pull=0;
    text.textContent="";
    for(const part of parts){
      const span=document.createElementNS("http://www.w3.org/2000/svg","tspan");
      span.textContent=part;
      if(ACCIDENTAL.test(part)){
        const g=gaps(part,font),shift=g?accidentalShifts(g.left,g.right,size):{before:0,after:0};
        if(shift.before+pull)span.setAttribute("dx",String(-(shift.before+pull)));
        pull=shift.after;
      }else if(pull){span.setAttribute("dx",String(-pull));pull=0}
      text.appendChild(span);
    }
  });
}
