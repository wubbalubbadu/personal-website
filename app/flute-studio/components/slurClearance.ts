/**
 * A last pass over slurs, after reshapeSlurs: lifts only the slurs that still cut through a note.
 *
 * reshapeSlurs shapes every slur and clears the notes it considers, but it skips notes far from the line between the
 * slur's ends and notes near its ends, so over a run that climbs into ledger lines (Arnold Fantasy, bars 39, 51, 100,
 * 130, 138) the arc went through the high notes. This pass leaves every slur that clears its notes exactly as drawn
 * and only moves the others, by the least that clears them.
 *
 * Each slur is a filled band: two cubic curves (the edge nearer the notes and the outer edge). A colliding slur gets
 * both edges' control points moved away from the notes; its ends stay on their notes. An end at a line break (a slur
 * carried over from or onto the next line, with no note there) moves with the arc. The lift is capped at four staff
 * spaces so a misread can never throw a slur across the page.
 */
type Cubic = [number, number, number, number, number, number, number, number];
const NUMBER = /-?\d*\.?\d+(?:e-?\d+)?/g;

function point(c: Cubic, t: number) {
  const m = 1 - t;
  return {
    x: m * m * m * c[0] + 3 * m * m * t * c[2] + 3 * m * t * t * c[4] + t * t * t * c[6],
    y: m * m * m * c[1] + 3 * m * m * t * c[3] + 3 * m * t * t * c[5] + t * t * t * c[7],
  };
}
/** The curve's parameter where it reaches x (curves here run left to right). */
function paramAt(c: Cubic, x: number) {
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (point(c, mid).x < x) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}

export function liftCollidingSlurs(root: Element): number {
  let lifted = 0;
  root.querySelectorAll<SVGSVGElement>("svg").forEach(svg => {
    const heads = [...svg.querySelectorAll<SVGGraphicsElement>(".vf-notehead")].slice(0, 40).map(head => head.getBBox().height).filter(h => h > 0).sort((a, b) => a - b);
    const space = heads.length ? heads[Math.floor(heads.length / 2)] : 10;
    const gap = .4 * space, cap = 4 * space;
    svg.querySelectorAll<SVGPathElement>("g.vf-curve > path").forEach(path => {
      // Only this line of music: a slur's group sits inside its system's group.
      const system = path.closest(".staffline") ?? svg;
      const box = (e: SVGGraphicsElement) => { const b = e.getBBox(); return { x: b.x + b.width / 2, top: b.y, bottom: b.y + b.height }; };
      const noteheads = [...system.querySelectorAll<SVGGraphicsElement>(".vf-notehead")].map(box);
      const obstacles = [...noteheads, ...[...system.querySelectorAll<SVGGraphicsElement>(".vf-stem")].map(box)];
      const d = path.getAttribute("d") ?? "";
      const n = (d.match(NUMBER) ?? []).map(Number);
      if (n.length !== 16) return;
      const near = n.slice(0, 8) as Cubic;
      const far = [n[14], n[15], n[12], n[13], n[10], n[11], n[8], n[9]] as Cubic;
      const [x0, y0, , , , , x3, y3] = near;
      if (!(x3 - x0 > 1)) return;
      // Ends far apart vertically: not an arc over one line (OSMD sometimes draws a slur across a line break as one
      // diagonal piece, Elysian Fields bars 45 to 47). Left exactly as drawn.
      if (Math.abs(y3 - y0) > 5 * space) return;
      // Only a plain arc: both control points on the same side of the line between the ends. A slur that bends both ways
      // (an S, as OSMD draws some slurs that cross a line break) is left exactly as drawn; shifting it bent it further
      // into a stray diagonal (Elysian Fields, bar 47).
      const chord = (x: number) => y0 + (y3 - y0) * (x - x0) / (x3 - x0);
      const side1 = near[3] - chord(near[2]), side2 = near[5] - chord(near[4]);
      if (Math.sign(side1) !== Math.sign(side2) || Math.abs(side1) < .5 || Math.abs(side2) < .5) return;
      const up = side1 < 0;
      // The edge facing the notes.
      const inner = up === (point(near, .5).y > point(far, .5).y) ? near : far;
      const staves = [...system.querySelectorAll<SVGGraphicsElement>(".vf-measure")].map(m => m.getBBox());
      const left = Math.min(...staves.map(b => b.x)), right = Math.max(...staves.map(b => b.x + b.width));
      const freeStart = x0 < left + 30 && !noteheads.some(h => Math.abs(h.x - x0) < 25);
      const freeEnd = x3 > right - 30 && !noteheads.some(h => Math.abs(h.x - x3) < 25);
      // How far a point at t moves when the control points (and any free end) move by 1.
      const reach = (t: number) => { const m = 1 - t; return 3 * t * m * m + 3 * t * t * m + (freeStart ? m * m * m : 0) + (freeEnd ? t * t * t : 0); };
      let need = 0;
      for (const note of obstacles) {
        // The notes the slur starts and ends on are what it attaches to, not obstacles.
        if (note.x < x0 + 14 || note.x > x3 - 14) continue;
        const t = paramAt(inner, note.x), edge = point(inner, t).y;
        const overlap = up ? edge - (note.top - gap) : (note.bottom + gap) - edge;
        const r = reach(t);
        if (overlap > .5 && r > .05) need = Math.max(need, overlap / r);
      }
      if (!need) return;
      const shift = Math.min(need, cap) * (up ? -1 : 1);
      // y of: control points of both edges, plus the start (1, 15) or end (7, 9) when it is free.
      const moved = [3, 5, 11, 13, ...(freeStart ? [1, 15] : []), ...(freeEnd ? [7, 9] : [])];
      moved.forEach(i => { n[i] += shift; });
      let i = 0;
      path.setAttribute("d", d.replace(NUMBER, () => String(n[i++])));
      path.dataset.lifted = String(Math.round(shift * 10) / 10);
      lifted++;
    });
  });
  return lifted;
}

/** Redraws every slur arch the engraver drew (moved here from ScoreViewer on Dec 7 so the close-up view shares it). */
export function reshapeSlurs(root:Element){
  root.querySelectorAll<SVGSVGElement>("svg").forEach(svg=>{
    const curves=[...svg.querySelectorAll<SVGPathElement>("g.vf-curve > path")];
    if(!curves.length)return;
    // One staff space in this SVG's units, from the noteheads.
    const heads=[...svg.querySelectorAll<SVGGraphicsElement>(".vf-notehead")].slice(0,40).map(head=>head.getBBox().height).filter(height=>height>0).sort((a,b)=>a-b);
    const space=heads.length?heads[Math.floor(heads.length/2)]:10;
    const notes=[...svg.querySelectorAll<SVGGraphicsElement>("g.vf-stavenote")].map(note=>note.getBBox());
    const headCenters=[...svg.querySelectorAll<SVGGraphicsElement>(".vf-notehead")].map(head=>{const b=head.getBBox();return {x:b.x+b.width/2,y:b.y+b.height/2}});
    // Each stemmed note's stem side and tip, for the mixed-stems rule below.
    const stems=[...svg.querySelectorAll<SVGGElement>("g.vf-stavenote")].flatMap(note=>{
      const stem=note.querySelector<SVGGraphicsElement>(".vf-stem"),head=note.querySelector<SVGGraphicsElement>(".vf-notehead");
      if(!stem||!head)return [];
      const s=stem.getBBox(),h=head.getBBox(),headY=h.y+h.height/2,up=s.y+s.height/2<headY;
      return [{x:h.x+h.width/2,headY,up,tip:up?s.y:s.y+s.height}];
    });
    /** The notehead an end of a slur belongs to, or null for the open end of a slur carried over a line break. */
    // Dec 7: by height too. A page is one SVG, so x alone could pick a note on another line straight above or below.
    // Up to 9 spaces off covers an end hung from the stem tip of a note on ledger lines; the nearest in height wins.
    const headAt=(x:number,y:number)=>{let best:{x:number;y:number}|null=null;const cost=(h:{x:number;y:number})=>Math.abs(h.x-x)+Math.abs(h.y-y);for(const head of headCenters)if(Math.abs(head.x-x)<2*space&&Math.abs(head.y-y)<9*space&&(!best||cost(head)<cost(best)))best=head;return best};
    curves.forEach(path=>{
      const n=(path.getAttribute("d")?.match(/-?\d*\.?\d+(?:e-?\d+)?/g)??[]).map(Number);
      if(n.length<12)return;
      let [x0,rawY0,,,,,x3,rawY3]=n;
      const [,,c1x,c1y,c2x,c2y,,,,y3b]=n;
      const dx0=x3-x0;
      if(!(Math.abs(dx0)>1))return;
      // Up or down, whichever side OSMD put it on (the control points'
      // side of the line between the ends).
      const chordAt=(x:number)=>rawY0+(rawY3-rawY0)*(x-x0)/dx0;
      let up=((c1y-chordAt(c1x))+(c2y-chordAt(c2x)))<0;
      // Dec 5 (her Scale Studio photos): where the ends say otherwise, the ends win. Both ends sit above their noteheads
      // for a slur over the notes; OSMD's control points on a short slur ending at a staccato dot could point the other
      // way, and the arch then bent back through the notes as a V or an S.
      const head0=headAt(x0,rawY0),head3=headAt(x3,rawY3);
      if(head0&&head3){const above=(rawY0-head0.y)+(rawY3-head3.y)<0;if(above!==up&&Math.abs((rawY0-head0.y)+(rawY3-head3.y))>.5*space)up=above}
      // Dec 7 (her iPad, Gluck bars 4, 12, 24; Syrinx; Sicilienne): a slur that starts on the note where a grace-note
      // slur ends came out hung from the stem tips, about four spaces off the heads on the stem side. Engravers put a
      // slur on the notehead side when both ends' stems point away, so when both ends sit that far out on the same
      // side the slur moves to the other side, just off the heads.
      if(head0&&head3){
        const off0=rawY0-head0.y,off3=rawY3-head3.y;
        if(Math.sign(off0)===Math.sign(off3)&&Math.abs(off0)>2.5*space&&Math.abs(off3)>2.5*space){
          up=off0>0;const lift=up?-space:space;rawY0=head0.y+lift;rawY3=head3.y+lift;
        }
      }
      // Dec 7 (Sicilienne bars 1 to 4, 8 to 9): a slur under the notes is only right when every stem in it points up.
      // OSMD also put slurs over mixed stems underneath, where they ran through the note names. With any stem down the
      // slur goes over the notes, as engravers set it: just above a stem-down end, just above the stem tip of a
      // stem-up end.
      if(!up&&head0&&head3){
        const within=stems.filter(n=>n.x>=x0-space&&n.x<=x3+space&&Math.abs(n.headY-(head0.y+head3.y)/2)<7*space);
        if(within.some(n=>!n.up)){
          const endAt=(head:{x:number;y:number})=>{const n=within.find(item=>Math.abs(item.x-head.x)<.6*space&&Math.abs(item.headY-head.y)<.6*space);return n?.up?n.tip-.5*space:head.y-space};
          up=true;rawY0=endAt(head0);rawY3=endAt(head3);
        }
      }
      // A slur carried over a line break: OSMD starts the second half at the very left of the staff, so it arched over
      // the clef and key signature as one huge curve (and ends the first half at the right edge). Engravers start it
      // just before its note, nearly flat, so it reads as a continuation.
      if(!head0&&head3&&x3-x0>3*space){x0=x3-2.5*space;rawY0=rawY3}
      // Dec 7: the first half runs on to the end of the line, level, as printed parts do. Cut to a short stub it read
      // as a tie (Sicilienne bar 44, a whole phrase).
      if(head0&&!head3&&x3-x0>3*space){rawY3=rawY0}
      const dx=x3-x0,dir=up?-1:1;
      // A slur over a big leap does not have to run from notehead to
      // notehead: the end nearer the notes is moved out (up for a slur
      // above) until the slope is at most 45°, as engravers do. Any
      // stricter and a slur over an octave leap floats off its first note.
      const maxRise=Math.abs(dx);
      let y0=rawY0,y3=rawY3;
      if(Math.abs(y3-y0)>maxRise){
        if(up){if(y0>y3)y0=y3+maxRise;else y3=y0+maxRise}
        else{if(y0<y3)y0=y3-maxRise;else y3=y0-maxRise}
      }
      const dy=y3-y0,width=Math.abs(dx);
      const ends=Math.min(Math.abs(y3b-n[7])||.5,1);
      let height=Math.min(2.2,Math.max(.8,.45*Math.sqrt(width/space)))*space;
      // Clear any note between the two ends (the end notes themselves are
      // what the slur starts and stops at, so they are not obstacles).
      const margin=.5*space;
      for(const box of notes){
        const t=(box.x+box.width/2-x0)/dx;
        if(t<.12||t>.88)continue;
        const chordY=y0+dy*t,edge=up?box.y:box.y+box.height;
        // Only notes on this staff line count. Without this a note in the system below, whose bottom edge is still within 8 spaces, read as sitting under the slur and bowed it into a tall thin arc (Köhler Op. 33 Book 1 No. 1, bar 45).
        if(Math.abs(box.y+box.height/2-chordY)>5*space)continue;
        if(Math.abs(edge-chordY)>8*space)continue;
        const reach=up?chordY-(edge-margin):(edge+margin)-chordY;
        if(reach>0)height=Math.max(height,Math.min(4*space,reach/(3*t*(1-t))*.75));
      }
      // Symmetric cubic: both control points lifted by c gives an apex of
      // 0.75c; the second edge is lifted a little more for the thickness.
      const c=height/.75,k=.18*space/.75;
      const at=(f:number,off:number)=>`${x0+dx*f} ${y0+dy*f+dir*off}`;
      path.setAttribute("d",`M${x0} ${y0}C${at(.2,c)},${at(.8,c)},${x3} ${y3}L${x3} ${y3+dir*ends}C${at(.8,c+k)},${at(.2,c+k)},${x0} ${y0+dir*ends}Z`);
    });
  });
}
