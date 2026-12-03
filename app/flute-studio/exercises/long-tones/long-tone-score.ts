/**
 * Long-tone exercises, generated rather than transcribed.
 *
 * Both books work the same way. Moyse starts on a good mf B and walks a
 * small shape down to the bottom of the flute — or up — moving it one
 * semitone at a time; his four exercises differ only in how far apart the
 * notes inside that shape are. Wye instead pins the B down and reaches
 * further from it on each repetition: B–A, B–A♭, B–G. So there are really
 * only two ideas here, `walk` and `widen`, and every exercise in either
 * book is one of them with different numbers.
 *
 * That is why nothing below mentions Moyse or Wye. A melodic exercise
 * later is the same object with a longer shape.
 *
 * Kept separate from scale-score.ts: a scale is a path through a key, a
 * long tone is a shape on a chromatic ladder with no key and no degrees.
 */

import { registerForMidi } from "../../../../content/fingerings/flute";

/** Note values, as multiples of a quarter note. */
const VALUE_BEATS = { quarter: 1, half: 2, dottedHalf: 3, whole: 4 } as const;
export type NoteValue = keyof typeof VALUE_BEATS;
/** How many quarter-note beats a note value lasts (the Close-up follow lane lays notes out by it). */
export const valueBeats = (value: NoteValue) => VALUE_BEATS[value];

/**
 * The B Moyse tells you to find before anything else — the high B, not the
 * one an octave below it. Everything starts here and walks outwards.
 */
export const PIVOT_MIDI = 83;
/** Low B — the bottom of the instrument. */
export const LOWEST_MIDI = 59;
/** High D — as far up as these books ask you to go. */
export const HIGHEST_MIDI = 98;

/** The stretch of the flute an exercise is asked to cover. */
export type ToneSpan = { low: number; high: number };

/**
 * Where the exercise runs, shared by every exercise on the page rather
 * than set per exercise — a student who only has two octaves has them for
 * held notes and for Moyse alike.
 */
export const RANGE_PRESETS = [
  { id: "standard", label: "Low C to high C", zh: "低音 C 到高音 C", low: 60, high: 96 },
  { id: "full", label: "Low B to high D", zh: "低音 B 到高音 D", low: 59, high: 98 },
] as const;
export type RangePresetId = (typeof RANGE_PRESETS)[number]["id"] | "custom";


/**
 * Every semitone of the range, in order, split into registers.
 *
 * No pivot and no direction: this is not a shape being moved around, it is
 * the whole instrument one note at a time, which is why it takes none of
 * the pattern settings the other exercises do.
 */
export function heldNoteSections(span: ToneSpan) {
  const sections: { id: string; label: string; zh: string; notes: ToneNote[] }[] = [];
  for (let midi = span.low; midi <= span.high; midi += 1) {
    const register = registerForMidi(midi);
    const last = sections[sections.length - 1];
    const note: ToneNote = { ...spellMidi(midi, false), value: "whole", fermata: true };
    if (last && last.id === register.id) last.notes.push(note);
    else sections.push({ id: register.id, label: register.en, zh: register.zh, notes: [note] });
  }
  return sections;
}

export type Direction = "down" | "up";

export type TonePattern = {
  id: string;
  label: string;
  zhLabel: string;
  /**
   * Semitones between adjacent notes of a group — and the number of the
   * exercise in the book: his No. 1 moves in half steps, No. 2 in whole
   * steps, and so on.
   */
  step: number;
  /**
   * Notes per group, phase by phase. The exercise walks the whole range in
   * slurred pairs, then walks it again in threes, then in fives, then in
   * nines: the interval never changes, the phrase just gets longer, which
   * is the whole progression of one of his exercises.
   *
   * Confirmed against a transcription of the pages: every phase advances
   * its starting note by exactly (length - 1) x step, so the groups chain
   * head to tail rather than overlapping.
   */
  phases: readonly number[];
  /**
   * The dynamic shape every held note or one-breath group is played in (Customize, Nov 25), drawn under each bar.
   * The books leave dynamics "ad libitum"; these are the shapes flute teachers usually ask for. Absent: as written.
   */
  dynamics?: DynamicShapeId;
  /**
   * "octaves" (Nov 25): octave slurs instead of Moyse's chains. Each group is a note, the octave above, the note
   * again, so the top note has to match the bottom one in colour; walked a half step at a time, down from the B an
   * octave below the pivot and up from the C above it, so the two halves meet where Moyse's do.
   */
  kind?: "octaves" | "harmonics" | "bends";
};

/**
 * Dynamic shapes for long tones (Nov 25), read left to right under each held note or one-breath group: dynamics and
 * the hairpins between them. The swell is the singers' messa di voce. Drawn over the score by DynamicsLane
 * (ToneMarks.tsx), not engraved: OSMD puts every mark of a single held note at its start, so a swell's peak and its
 * last pp piled up on the first pp.
 */
export const DYNAMIC_SHAPES = [
  { id: "none", label: "As written", zh: "按谱面", short: "", parts: [] },
  { id: "soft", label: "Soft", zh: "弱奏", short: "pp", parts: ["pp"] },
  { id: "loud", label: "Loud", zh: "强奏", short: "ff", parts: ["ff"] },
  { id: "crescendo", label: "Crescendo", zh: "渐强", short: "pp < ff", parts: ["pp", "<", "ff"] },
  { id: "diminuendo", label: "Diminuendo", zh: "渐弱", short: "ff > pp", parts: ["ff", ">", "pp"] },
  { id: "swell", label: "Swell", zh: "渐强再渐弱", short: "pp < ff > pp", parts: ["pp", "<", "ff", ">", "pp"] },
  { id: "reverse", label: "Reverse swell", zh: "渐弱再渐强", short: "ff > pp < ff", parts: ["ff", ">", "pp", "<", "ff"] },
  // Dec 2: every note gets one of the shapes above, drawn at random (lanePartsFor). Shuffle draws again.
  { id: "random", label: "Random", zh: "随机", short: "random", parts: [] },
] as const satisfies readonly { id: string; label: string; zh: string; short: string; parts: readonly ("pp" | "ff" | "<" | ">")[] }[];
export type DynamicShapeId = (typeof DYNAMIC_SHAPES)[number]["id"];
export const dynamicShape = (id?: string) => DYNAMIC_SHAPES.find(shape => shape.id === id) ?? DYNAMIC_SHAPES[0];

/** Whether a dynamics lane is drawn at all (a shape with marks, or Random). */
export const dynamicsOn = (id?: string) => id === "random" || dynamicShape(id).parts.length > 0;

// Random dynamics: one draw number for the page, shared by the reader and the close-up so both show the same shape
// on the same note. Shuffle (Customize) changes it; components re-read it through useDynamicsDraw.
let dynamicsDraw = 1 + Math.floor(Math.random() * 1e9);
const drawListeners = new Set<() => void>();
export const reshuffleDynamics = () => { dynamicsDraw = 1 + Math.floor(Math.random() * 1e9); drawListeners.forEach(fn => fn()); };
export const subscribeDynamicsDraw = (fn: () => void) => { drawListeners.add(fn); return () => { drawListeners.delete(fn); }; };
export const currentDynamicsDraw = () => dynamicsDraw;
const RANDOM_POOL = DYNAMIC_SHAPES.filter(shape => shape.parts.length > 0);

/** The marks under bar `bar` (0-based, counted across the whole exercise). */
export function lanePartsFor(id: string | undefined, bar: number, draw = dynamicsDraw): readonly string[] {
  if (id !== "random") return dynamicShape(id).parts;
  let h = (draw ^ Math.imul(bar + 1, 2654435761)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = (h ^ (h >>> 13)) >>> 0;
  return RANDOM_POOL[h % RANDOM_POOL.length].parts;
}

/**
 * The PDF copy's word for the dynamics shape (Nov 26). On screen the shape is drawn by DynamicsLane, which the PDF
 * never sees, so a printed swell came out with no dynamics at all. One line under the first bar says it instead,
 * since engraving it per note piles up (see DYNAMIC_SHAPES). Nothing when the shape is "as written".
 */
export function withPrintedDynamics(xml: string, id: DynamicShapeId, perNote: boolean): string {
  const shape = dynamicShape(id);
  if (!dynamicsOn(id)) return xml;
  const text = `${perNote ? "Every note" : "Every group"}: ${id === "random" ? "a different shape each time" : shape.short}`.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const words = `<direction placement="below"><direction-type><words font-style="italic" font-size="10">${text}</words></direction-type></direction>`;
  // Before bar 1's first note, after its repeat barline and heading.
  return xml.replace("<note>", `${words}<note>`);
}

export type ToneNote = { step: string; alter: number; octave: number; midi: number; value: NoteValue; fermata: boolean };
export type ToneBlock = { label: string; heading?: string; notes: ToneNote[] };

const SHARP_SPELLING = [
  ["C", 0], ["C", 1], ["D", 0], ["D", 1], ["E", 0], ["F", 0],
  ["F", 1], ["G", 0], ["G", 1], ["A", 0], ["A", 1], ["B", 0],
] as const;
const FLAT_SPELLING = [
  ["C", 0], ["D", -1], ["D", 0], ["E", -1], ["E", 0], ["F", 0],
  ["G", -1], ["G", 0], ["A", -1], ["A", 0], ["B", -1], ["B", 0],
] as const;

/**
 * Long tones carry no key signature, so every accidental is written out
 * and the only question is which way to spell it. The books use the
 * direction of travel: flats going down, sharps going up.
 */
export function spellMidi(midi: number, preferFlats: boolean) {
  const [step, alter] = (preferFlats ? FLAT_SPELLING : SHARP_SPELLING)[((midi % 12) + 12) % 12];
  return { step, alter, octave: Math.floor(midi / 12) - 1, midi };
}

/**
 * The twelve names as a flutist writes them — sharps where the sharp
 * spelling is the common one, flats where it is not. Used by the range
 * picker, which is choosing a note rather than notating one, so it wants
 * one name per key rather than both spellings.
 */
export const PITCH_CLASSES = [
  { pc: 0, label: "C" }, { pc: 1, label: "C\u266f" }, { pc: 2, label: "D" }, { pc: 3, label: "E\u266d" },
  { pc: 4, label: "E" }, { pc: 5, label: "F" }, { pc: 6, label: "F\u266f" }, { pc: 7, label: "G" },
  { pc: 8, label: "A\u266d" }, { pc: 9, label: "A" }, { pc: 10, label: "B\u266d" }, { pc: 11, label: "B" },
] as const;

/** Octaves the flute actually reaches, for the picker's dropdown. */
export const OCTAVES = [3, 4, 5, 6, 7];

export const midiFor = (octave: number, pc: number) => (octave + 1) * 12 + pc;
export const octaveOf = (midi: number) => Math.floor(midi / 12) - 1;
export const pitchClassOf = (midi: number) => ((midi % 12) + 12) % 12;

export const noteName = (midi: number, preferFlats = true) => {
  const { step, alter, octave } = spellMidi(midi, preferFlats);
  return `${step}${alter < 0 ? "♭" : alter > 0 ? "♯" : ""}${octave}`;
};

/**
 * Where the exercise actually begins.
 *
 * Moyse starts on a good B, but the range is a fact about the player, not
 * about the exercise — a student who only has two octaves still gets to do
 * this. When B is inside their range it stays the anchor; when it is not,
 * the nearest note they have takes its place, which is what a teacher
 * would do. Anchoring on B regardless produced an empty page for any range
 * that did not happen to contain it.
 */
const startingNote = (span: ToneSpan) => Math.max(span.low, Math.min(span.high, PIVOT_MIDI));

/**
 * One phase of the exercise: the same group length walked from the pivot
 * to the end of the range, each group starting where the last one
 * finished.
 */
function phaseBlocks(pattern: TonePattern, length: number, direction: Direction, span: ToneSpan): ToneBlock[] {
  const sign = direction === "down" ? -1 : 1;
  const flats = direction === "down";
  const advance = (length - 1) * pattern.step;
  const blocks: ToneBlock[] = [];
  if (advance <= 0) return blocks;
  for (let seed = startingNote(span); ; seed += sign * advance) {
    const midis = Array.from({ length }, (_, index) => seed + sign * index * pattern.step);
    if (midis.some(midi => midi < span.low || midi > span.high)) break;
    blocks.push({
      label: noteName(midis[0], flats),
      notes: midis.map((midi, index) => ({
        ...spellMidi(midi, flats),
        // Every note passes through except the one you land on, which is
        // the point of the exercise and is held.
        value: index === midis.length - 1 ? "half" : "quarter",
        fermata: false,
      })),
    });
  }
  // The last group of a phase closes on a held note rather than moving on.
  const last = blocks[blocks.length - 1];
  if (last) {
    const tail = last.notes[last.notes.length - 1];
    last.notes[last.notes.length - 1] = { ...tail, value: "whole", fermata: true };
  }
  return blocks;
}

/**
 * The whole exercise in one direction: pairs first, then threes, then
 * fives, then nines, each phase covering the range again.
 */
export function toneBlocks(pattern: TonePattern, direction: Direction, span: ToneSpan): ToneBlock[][] {
  if (pattern.kind === "octaves") return [octaveBlocks(direction, span)].filter(phase => phase.length);
  if (pattern.kind === "harmonics") return [harmonicBlocks(direction, span)].filter(phase => phase.length);
  if (pattern.kind === "bends") return [bendBlocks(direction, span)].filter(phase => phase.length);
  return pattern.phases.map(length => phaseBlocks(pattern, length, direction, span)).filter(phase => phase.length);
}

/** Octave slurs: low, octave up, low again, a half step further each group (see TonePattern.kind). */
function octaveBlocks(direction: Direction, span: ToneSpan): ToneBlock[] {
  const flats = direction === "down";
  const top = startingNote(span);
  const blocks: ToneBlock[] = [];
  const add = (low: number) => blocks.push({
    label: noteName(low, flats),
    notes: [low, low + 12, low].map((midi, index) => ({ ...spellMidi(midi, flats), value: index === 2 ? "whole" : "half", fermata: false })),
  });
  if (direction === "down") for (let low = Math.min(top, span.high) - 12; low >= span.low; low--) add(low);
  else for (let low = Math.max(top - 11, span.low); low + 12 <= span.high; low++) add(low);
  const last = blocks[blocks.length - 1];
  if (last) last.notes[2] = { ...last.notes[2], fermata: true };
  return blocks;
}

/** Partials above the fingered note, in semitones: the octave, the twelfth and the double octave. */
export const HARMONIC_STEPS = [0, 12, 19, 24];
/** The low notes harmonics are fingered on: low C up to F sharp, past which the double octave runs out of flute. */
const HARMONIC_LOW = 60, HARMONIC_HIGH = 66;
/**
 * Harmonics (Nov 25), after Trevor Wye's tone book: finger one low note and play up its series (C4 fingering: C4,
 * C5, G5, C6) by air and lip alone. The fingered note is always the group's lowest (first going up, last coming
 * down), so the phase heading says so once instead of a word over every bar (those collided with it). The pitch you hear
 * is the target, so Pitch mode shows whether each harmonic sits true. Ascending walks the fingerings up from low C,
 * descending plays each series from the top, from F sharp down.
 */
function harmonicBlocks(direction: Direction, span: ToneSpan): ToneBlock[] {
  const flats = direction === "down";
  const steps = direction === "down" ? [...HARMONIC_STEPS].reverse() : HARMONIC_STEPS;
  const lows: number[] = [];
  for (let low = HARMONIC_LOW; low <= HARMONIC_HIGH; low++) if (low >= span.low && low + 24 <= span.high) lows.push(low);
  if (direction === "down") lows.reverse();
  const blocks = lows.map(low => ({
    label: noteName(low, flats),
    notes: steps.map((step, index) => ({ ...spellMidi(low + step, flats), value: (index === steps.length - 1 ? "half" : "quarter") as NoteValue, fermata: false })),
  }));
  const last = blocks[blocks.length - 1];
  if (last) last.notes[last.notes.length - 1] = { ...last.notes[last.notes.length - 1], value: "whole", fermata: true };
  return blocks;
}

/**
 * Pitch bends (Nov 25), after Trevor Wye: hold a note, bend it down a half step with the lips and air alone (jaw and
 * lip angle, no fingers), then bring it back. Written as note, half step below, note; the fingering stays on the
 * first note, which the phase heading says once. Pitch mode shows how far each bend really gets. Walks the range a
 * half step at a time like Octave slurs, down from the pivot and up from an octave below it.
 */
function bendBlocks(direction: Direction, span: ToneSpan): ToneBlock[] {
  const flats = direction === "down";
  const top = startingNote(span);
  const blocks: ToneBlock[] = [];
  const add = (note: number) => blocks.push({
    label: noteName(note, flats),
    notes: [note, note - 1, note].map((midi, index) => ({ ...spellMidi(midi, flats), value: index === 2 ? "whole" : "half", fermata: false })),
  });
  if (direction === "down") for (let note = Math.min(top, span.high); note - 1 >= span.low; note--) add(note);
  else for (let note = Math.max(top - 11, span.low + 1); note <= span.high && note <= top + 12; note++) add(note);
  const last = blocks[blocks.length - 1];
  if (last) last.notes[2] = { ...last.notes[2], fermata: true };
  return blocks;
}


const DIVISIONS = 4;

function noteXml(note: ToneNote, slur: "start" | "stop" | null) {
  const notations: string[] = [];
  if (slur === "start") notations.push('<slur type="start" number="1"/>');
  if (slur === "stop") notations.push('<slur type="stop" number="1"/>');
  if (note.fermata) notations.push('<fermata type="upright"/>');
  const dot = note.value === "dottedHalf" ? "<dot/>" : "";
  const type = note.value === "dottedHalf" ? "half" : note.value;
  return `<note><pitch><step>${note.step}</step><alter>${note.alter}</alter><octave>${note.octave}</octave></pitch>`
    + `<duration>${VALUE_BEATS[note.value] * DIVISIONS}</duration>${dot}<type>${type}</type>`
    + `${notations.length ? `<notations>${notations.join("")}</notations>` : ""}</note>`;
}

/**
 * One group as one measure.
 *
 * A measure per group rather than a strict metre: these are read as
 * shapes, and the barline's job here is to close the repeat, not to count
 * beats. The time signature is emitted but not printed, exactly as the
 * scale book does it, so the engraver still has something to space
 * against.
 */
function groupXml(block: ToneBlock, pattern: TonePattern, number: number) {
  const beats = block.notes.reduce((total, note) => total + VALUE_BEATS[note.value], 0);
  const attributes = number === 1
    ? `<attributes><divisions>${DIVISIONS}</divisions><key><fifths>0</fifths></key>`
      + `<time print-object="no"><beats>${beats}</beats><beat-type>4</beat-type></time>`
      + `<clef><sign>G</sign><line>2</line></clef></attributes>`
    : "";
  const heading = block.heading
    ? `<direction placement="above"><direction-type><words font-weight="bold" font-size="11">${block.heading}</words></direction-type></direction>`
    : "";
  // Every group repeats — the instruction is to play each one twice.
  const open = '<barline location="left"><bar-style>heavy-light</bar-style><repeat direction="forward"/></barline>';
  const close = '<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>';
  const notes = block.notes.map((note, index) => {
    // The whole group is under one slur: it is one breath.
    const slur = block.notes.length < 2 ? null
      : index === 0 ? "start" as const
      : index === block.notes.length - 1 ? "stop" as const
      : null;
    return noteXml(note, slur);
  }).join("");
  return `<measure number="${number}" implicit="yes">${attributes}${open}${heading}${notes}${close}</measure>`;
}

/**
 * The held-note book: every note of the range, one to a bar, each with the
 * register it belongs to named above the first of them.
 *
 * Each register starts on a new line whether or not line breaks are on —
 * the heading is the point of the split, and a heading stranded mid-line
 * reads as a label on one note rather than on the section it opens.
 */
export function heldNotesMusicXML(span: ToneSpan, newLines = false, zh = false): string {
  let number = 0;
  const measures = heldNoteSections(span).flatMap((section, sectionIndex) =>
    section.notes.map((note, noteIndex) => {
      number += 1;
      const first = noteIndex === 0;
      const attributes = number === 1
        ? `<attributes><divisions>${DIVISIONS}</divisions><key><fifths>0</fifths></key>`
          + `<time print-object="no"><beats>4</beats><beat-type>4</beat-type></time>`
          + `<clef><sign>G</sign><line>2</line></clef></attributes>`
        : "";
      const brk = (first && sectionIndex > 0) || (newLines && !first) ? '<print new-system="yes"/>' : "";
      const heading = first
        ? `<direction placement="above"><direction-type><words font-weight="bold" font-size="11">${zh ? section.zh : section.label}</words></direction-type></direction>`
        : "";
      const open = '<barline location="left"><bar-style>heavy-light</bar-style><repeat direction="forward"/></barline>';
      const close = '<barline location="right"><bar-style>light-heavy</bar-style><repeat direction="backward"/></barline>';
      return `<measure number="${number}" implicit="yes">${attributes}${brk}${open}${heading}${noteXml(note, null)}${close}</measure>`;
    }));
  return `<?xml version="1.0" encoding="utf-8"?><score-partwise version="4.0">`
    + `<part-list><score-part id="P1"><part-name>Flute</part-name></score-part></part-list>`
    + `<part id="P1">${measures.join("")}</part></score-partwise>`;
}

/**
 * Both directions on one page: the descending exercise, then the ascending
 * one starting on a new line. Two pages would mean choosing between them,
 * and they are the same exercise.
 */
export function longToneMusicXML(pattern: TonePattern, span: ToneSpan, newLines = false, zh = false): string {
  let number = 0;
  const parts: string[] = [];
  for (const direction of ["down", "up"] as Direction[]) {
    const phases = toneBlocks(pattern, direction, span);
    phases.forEach((phase, phaseIndex) => {
      phase.forEach((block, blockIndex) => {
        number += 1;
        // A new line whenever the phrase length changes, and whenever the
        // exercise turns around: those are the seams a reader looks for.
        const seam = blockIndex === 0 && (phaseIndex > 0 || direction === "up");
        const heading = blockIndex === 0 ? phaseHeading(direction, phase[0].notes.length, pattern.kind, zh) : undefined;
        const body = groupXml({ ...block, heading }, pattern, number);
        parts.push(seam || (newLines && number > 1)
          ? body.replace(/(<measure[^>]*>)/, '$1<print new-system="yes"/>')
          : body);
      });
    });
  }
  return `<?xml version="1.0" encoding="utf-8"?><score-partwise version="4.0">`
    + `<part-list><score-part id="P1"><part-name>Flute</part-name></score-part></part-list>`
    + `<part id="P1">${parts.join("")}</part></score-partwise>`;
}

/**
 * What each phase is called on the page. Both halves of the exercise are
 * printed together, so which way this one runs has to be said out loud —
 * and the phrase length is what changes from phase to phase, so it is the
 * other half of the label.
 */
// Chinese headings for the screen (Nov 25). The PDF can't print Chinese (Latin-1 font), so it prints the English copy.
const ZH_KIND: Record<NonNullable<TonePattern["kind"]>, string> = { octaves: "八度", harmonics: "泛音", bends: "弯音" };
const phaseHeading = (direction: Direction, notes: number, kind?: TonePattern["kind"], zh = false) =>
  zh ? `${direction === "down" ? "下行" : "上行"}，${
    kind === "harmonics" ? `全程按${direction === "down" ? "最后" : "第一"}个音的指法`
    : kind === "bends" ? "用嘴唇把音压低，手指保持第一个音"
    : kind ? ZH_KIND[kind] : `${notes} 个音`}`
  : kind === "harmonics" ? `${direction === "down" ? "Descending, finger the last note throughout" : "Ascending, finger the first note throughout"}`
  : kind === "bends" ? `${direction === "down" ? "Descending" : "Ascending"}, bend down with the lips, fingers stay on the first note`
  : `${direction === "down" ? "Descending" : "Ascending"}${kind ? `, ${kind}` : `, ${notes} notes`}`;


/**
 * Moyse's four, which are one exercise at four spacings rather than four
 * exercises — so they are offered as one entry with the interval chosen
 * separately, which is how the book reads.
 */
/**
 * Every interval gets the same phases. A wider interval covers the range
 * in fewer groups, and a phrase long enough to run off the end of the
 * flute produces no groups at all and drops out on its own (see
 * toneBlocks) — so the phase list says what the exercise IS rather than
 * hard-coding which ones happen to fit, which is how the 5-note phrase
 * went missing from major thirds.
 */
const PHASES = [2, 3, 5, 9];
export const toneIntervals = [
  { id: "moyse-1", label: "Half steps", zh: "半音", step: 1, phases: PHASES },
  { id: "moyse-2", label: "Whole steps", zh: "全音", step: 2, phases: PHASES },
  { id: "moyse-3", label: "Minor thirds", zh: "小三度", step: 3, phases: PHASES },
  { id: "moyse-4", label: "Major thirds", zh: "大三度", step: 4, phases: PHASES },
] as const;

export const tonePatterns: readonly TonePattern[] = toneIntervals.map(interval => ({
  id: interval.id,
  label: interval.label,
  zhLabel: interval.zh,
  step: interval.step,
  phases: interval.phases,
}));

export const patternById = (id: string) => tonePatterns.find(pattern => pattern.id === id) ?? tonePatterns[0];

/** The Octaves exercise as a pattern, so the reader, pitch marks and dynamics treat it like Moyse's. */
export const octavePattern: TonePattern = { id: "octaves", label: "Octaves", zhLabel: "八度", step: 12, phases: [3], kind: "octaves" };
/** Harmonics, likewise a pattern so pitch marks, the hold meter and dynamics work unchanged. */
export const harmonicPattern: TonePattern = { id: "harmonics", label: "Harmonics", zhLabel: "泛音", step: 12, phases: [4], kind: "harmonics" };
/** Pitch bends, likewise. */
export const bendPattern: TonePattern = { id: "bends", label: "Pitch bends", zhLabel: "弯音", step: 1, phases: [3], kind: "bends" };

/** A close-up uses the same notes, slurs and fermatas as the complete book. */
export function toneGroupMusicXML(block: ToneBlock, pattern: TonePattern): string {
  return `<?xml version="1.0" encoding="utf-8"?><score-partwise version="4.0"><part-list><score-part id="P1"><part-name>Flute</part-name></score-part></part-list><part id="P1">${groupXml({...block,heading:undefined}, pattern, 1)}</part></score-partwise>`;
}
