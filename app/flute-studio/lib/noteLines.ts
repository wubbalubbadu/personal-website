/** Plain text helpers for moving lines between notes (Recipe book, Nov 25). No imports, so tests can load it alone. */
/**
 * The lines a selection touches, taken out of the text (sorting Not sorted yet into a recipe, Nov 25). A selection
 * is widened to whole lines; just a caret takes the line it sits on. Blank lines left behind are tidied away.
 */
export function takeLines(text:string,start:number,end:number):{taken:string;rest:string}{
  const from=start>0?text.lastIndexOf("\n",start-1)+1:0;
  const stop=text.indexOf("\n",Math.max(end,start)-(end>start&&text[end-1]==="\n"?1:0));
  const to=stop===-1?text.length:stop;
  const taken=text.slice(from,to).split("\n").filter(line=>line.trim()).join("\n");
  const rest=(text.slice(0,from)+text.slice(to+1)).replace(/\n{3,}/g,"\n\n").replace(/^\n+|\n+$/g,"");
  return {taken,rest};
}

/** Adds lines to the end of a recipe's note, on a new line. */
export const appendLines=(note:string,lines:string)=>note.trim()?`${note.replace(/\n+$/,"")}\n${lines}`:lines;
