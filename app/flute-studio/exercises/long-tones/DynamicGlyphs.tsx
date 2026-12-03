/**
 * Dynamic letters and hairpins drawn like the engraved score (Dec 2). The p and f outlines are VexFlow's own glyphs
 * (vexflow_font.js "vbf" and "vba", the ones OSMD engraves with), turned into SVG paths in font units (y down), so
 * pp and ff match the music above them instead of an italic Times letter. Advances are VexFlow's TextDynamics widths.
 */
const GLYPHS={
  p:{d:"M185 -383C187 -383 191 -384 196 -384C230 -384 259 -365 277 -334C281 -324 288 -306 288 -301C288 -298 288 -297 288 -297C289 -297 291 -299 294 -302C323 -338 367 -367 394 -370C398 -370 401 -371 404 -371C453 -371 498 -328 510 -272C513 -262 513 -251 513 -237C513 -217 511 -192 507 -172C487 -59 412 26 326 34C322 36 318 36 314 36C298 36 283 31 274 24L265 16C246 1 232 -20 224 -44C224 -47 223 -49 223 -49C223 -49 223 -49 223 -49C221 -48 149 194 149 197C149 197 149 198 149 198C149 202 155 205 170 210C174 210 175 212 187 215C201 219 204 222 204 231C204 240 202 242 197 245L194 248L76 248L-42 248L-46 245C-51 242 -53 240 -53 231C-53 222 -49 217 -35 215C-21 212 -20 212 -13 210C-10 209 -8 208 -6 208C-6 208 -2 206 0 206C13 201 21 195 25 188C28 183 163 -276 163 -280C163 -283 164 -287 166 -291C167 -295 167 -299 167 -302C167 -315 161 -324 155 -324C155 -324 155 -324 155 -324C125 -322 85 -280 65 -230C61 -217 58 -215 53 -215C53 -215 51 -215 51 -215C46 -215 42 -217 42 -224C42 -231 47 -244 57 -263C77 -305 104 -337 140 -360C144 -365 149 -369 152 -370C157 -376 172 -381 185 -383ZM374 -306C371 -308 368 -308 366 -308C348 -308 321 -294 300 -273C288 -262 287 -259 284 -254C283 -249 281 -245 280 -242C279 -240 270 -213 257 -169L236 -98L236 -93C238 -77 243 -61 251 -48C258 -37 272 -27 279 -27C279 -27 280 -27 281 -27C281 -27 287 -30 291 -31C334 -52 378 -109 396 -170C402 -197 406 -224 406 -247C406 -259 405 -270 401 -277C397 -290 383 -303 374 -306Z",min:-53.078125,max:513.140625,advance:512},
  f:{d:"M460 -574C461 -574 462 -574 464 -574C470 -574 481 -574 488 -574C491 -574 498 -574 500 -573C543 -570 588 -538 594 -503C596 -498 597 -494 597 -488C597 -449 564 -417 528 -417C519 -417 510 -419 502 -423C477 -434 465 -458 465 -481C465 -499 472 -516 488 -528C490 -530 490 -530 490 -530C490 -530 490 -530 490 -530C488 -530 475 -523 468 -517C419 -485 377 -420 349 -340C348 -334 347 -330 347 -330C347 -328 363 -328 383 -328C423 -328 424 -328 428 -326C438 -320 442 -312 442 -302C442 -294 438 -285 430 -281C424 -277 426 -276 385 -276L377 -276L332 -276L330 -269C303 -126 250 9 178 117C129 194 69 237 1 249C-6 251 -13 251 -20 251C-65 251 -100 227 -114 187C-117 177 -118 166 -118 156C-118 116 -91 84 -51 84C-46 84 -39 86 -31 87C0 95 16 124 16 152C16 173 8 194 -12 205C-14 206 -16 208 -16 208C-16 208 -14 208 -14 208C-14 208 -12 208 -9 206C23 197 54 166 74 124C98 79 125 -22 172 -224C178 -252 183 -274 185 -276C185 -276 185 -276 185 -276C185 -276 181 -276 141 -276C96 -276 96 -276 91 -280C83 -285 77 -294 77 -302C77 -312 83 -320 91 -326C95 -328 96 -328 148 -328L198 -330L202 -341C249 -473 351 -566 460 -574Z",min:-118.421875,max:597.53125,advance:439},
} as const;
const TOP=-600,BOTTOM=270;

/** "pp", "ff", "p", "mf"... (p and f only). `size` is the drawn height in px of the whole em box. */
export function DynamicLetters({text,size=20,className}:{text:string;size?:number;className?:string}){
  const letters=[...text].filter((c):c is "p"|"f"=>c==="p"||c==="f");
  let x=0;const placed=letters.map(c=>{const at=x;x+=GLYPHS[c].advance;return {c,at}});
  if(!placed.length)return null;
  const left=placed[0].at+GLYPHS[placed[0].c].min-20,last=placed[placed.length-1],right=last.at+GLYPHS[last.c].max+20;
  const height=BOTTOM-TOP,width=right-left;
  return <svg className={className} viewBox={`${left} ${TOP} ${width} ${height}`} width={size*width/height} height={size} style={{width:size*width/height,height:size,overflow:"visible",flex:"none"}} aria-hidden="true">
    {placed.map((p,i)=><path key={i} d={GLYPHS[p.c].d} transform={`translate(${p.at} 0)`} fill="currentColor"/>)}
  </svg>;
}

/** A hairpin as engraved: two thin lines meeting at a point, opening about a staff space. Stretches to its box. */
export function Hairpin({opening,className,height=9}:{opening:"<"|">";className?:string;height?:number}){
  const d=opening==="<"?"M100 0.5 L0 5 L100 9.5":"M0 0.5 L100 5 L0 9.5";
  return <svg className={className} viewBox="0 0 100 10" preserveAspectRatio="none" style={{height,minHeight:height,maxHeight:height,overflow:"visible"}} aria-hidden="true">
    <path d={d} fill="none" stroke="currentColor" strokeWidth={1.2} strokeLinejoin="miter" vectorEffect="non-scaling-stroke"/>
  </svg>;
}

/** A whole shape (pp < ff > pp) as one small line of notation, for the Customize chips. */
export function DynamicShapeGlyph({parts,size=16}:{parts:readonly string[];size?:number}){
  return <span className="dynamic-shape-glyph" aria-hidden="true">{parts.map((p,i)=>p==="<"||p===">"?<Hairpin key={i} opening={p} className="dynamic-shape-glyph__wedge" height={Math.round(size*.6)}/>:<DynamicLetters key={i} text={p} size={size}/>)}</span>;
}
