'use client';
import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../i18n/LanguageContext';

const letters = 'CDEFGAB';
function parsePitch(value: string) {
  const match = /^([A-G])([♯♭]?)(\d)$/.exec(value);
  if (!match) throw new Error(`Invalid written pitch: ${value}`);
  const [,letter,accidental,octave] = match;
  return { key: `${letter.toLowerCase()}/${octave}`, accidental: accidental === '♯' ? '#' : accidental === '♭' ? 'b' : 'n', step: Number(octave)*7 + letters.indexOf(letter) };
}
/** One engraving implementation for the chart, embouchure, tool dock and trills. */
export function EngravedNote({ pitch, auxiliary, notation = 'quarter', width = 170, label, steady = false, fixedPlace = false }: {
  /** Keep the notehead in one place, centred, whatever stands in front of it (charts you drag through). */
  fixedPlace?: boolean;
  pitch: string; auxiliary?: string; notation?: 'quarter' | 'whole'; width?: number; label?: string;
  /** Same height and staff position for every note: ledger lines above the staff reach up out of the box instead of
   *  making it taller, so whatever sits below never moves as the note changes. */
  steady?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  const zh = useLanguage().lang === 'zh';
  useEffect(() => {
    let cancelled = false;
    const container = host.current!;
    import('vexflow').then(({default: Vex}) => {
      if (cancelled) return;
      const VF = Vex.Flow;
      const base = parsePitch(pitch), cuePitch = auxiliary ? parsePitch(auxiliary) : null;
      // Reserve room for ledger lines and the trill mark above high notes.
      const extra = Math.max(0, Math.max(base.step, cuePitch?.step ?? 0) - 38) * 5;
      const height = 165 + extra;
      container.replaceChildren();
      const renderer = new VF.Renderer(container, VF.Renderer.Backends.SVG);
      const engravingWidth = auxiliary ? 220 : 170;
      renderer.resize(engravingWidth, height);
      const context = renderer.getContext();
      const ink = getComputedStyle(container).color;
      context.setFillStyle(ink); context.setStrokeStyle(ink);
      const stave = new VF.Stave(8, 36 + extra, engravingWidth - 16);
      stave.addClef('treble').setContext(context).draw();
      const note = new VF.StaveNote({ keys: [base.key], duration: auxiliary ? 'h' : notation === 'whole' ? 'w' : 'q', stem_direction: base.step >= 34 ? -1 : 1 });
      if (base.accidental !== 'n') note.addAccidental(0, new VF.Accidental(base.accidental));
      if (cuePitch) {
        const cue = new VF.GraceNote({keys:[cuePitch.key],duration:'q',slash:false});
        cue.addAccidental(0, new VF.Accidental(cuePitch.accidental));
        note.addModifier(0, new VF.GraceNoteGroup([cue], false));
        note.addModifier(0, new VF.Ornament('tr').setPosition(VF.Modifier.Position.ABOVE));
      }
      const voice = new VF.Voice({num_beats: auxiliary ? 2 : notation === 'whole' ? 4 : 1, beat_value:4}).addTickables([note]);
      new VF.Formatter().joinVoices([voice]).formatToStave([voice],stave);
      // Dec 5 (her note: dragging the note made it hop sideways, and it sat far left with room to spare on the right).
      // The formatter puts the note just after whatever is in front of it, so an accidental or the trill's small note
      // pushed it right and dropped it back. The notehead now sits at one fixed place, in the middle of the space after
      // the clef, and anything in front of it is drawn to its left.
      if (fixedPlace) {
        const ticks = note.getTickContext();
        const target = (stave.getNoteStartX() + stave.getNoteEndX()) / 2 + (auxiliary ? 6 : 0);
        // The note's x is the stave's note start plus its tick context's x (the stave is only attached at draw time, so
        // getAbsoluteX here would leave the stave out). Centre the head, not its left edge.
        ticks.setX(target - stave.getNoteStartX() - note.getMetrics().noteWidth / 2);
      }
      voice.draw(context,stave);
      const svg = container.querySelector('svg');
      svg?.setAttribute('viewBox',steady?`0 ${extra} ${engravingWidth} 165`:`0 0 ${engravingWidth} ${height}`);
      if (svg && steady) { svg.style.overflow='visible'; svg.setAttribute('height','165'); }
      svg?.setAttribute('aria-hidden','true');
      if (svg) { svg.style.width='100%'; svg.style.height='auto'; svg.style.display='block'; }
    }).catch(() => { if (!cancelled) setFailed(true); });
    // The next note's drawing replaces this one when it is ready; emptying here showed a blank instant (a flicker).
    return () => { cancelled = true; };
  }, [pitch,auxiliary,notation,steady,fixedPlace]);
  return <div role="img" aria-label={label ?? (zh ? (auxiliary ? `${pitch} 到 ${auxiliary} 的颤音；主音前有一个小装饰音` : `高音谱表上的 ${pitch}`) : auxiliary ? `${pitch} trill to ${auxiliary}; small auxiliary note before the main note` : `${pitch} on the treble staff`)} style={{width,maxWidth:'100%'}}>
    <div ref={host}/>{failed && <span>{zh ? "无法显示乐谱" : "Notation unavailable"}</span>}
  </div>;
}
