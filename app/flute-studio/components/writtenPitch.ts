/**
 * The pitch as printed (Dec 6: Greensleeves' G♯ was labelled A♭). Playback spells every black key one fixed way,
 * which is right for sound and wrong for a name: the label must say what the page says. Letter and accidental come
 * from the note itself; the octave is the letter's, so B♯3 stays B♯3 rather than becoming C4.
 */
const ALTER_GLYPH: Record<number, string> = { [-2]: "𝄫", [-1]: "♭", 0: "", 1: "♯", 2: "𝄪" };
const NOTE_ENUM_LETTERS: Record<number, string> = { 0: "C", 2: "D", 4: "E", 5: "F", 7: "G", 9: "A", 11: "B" };
export function writtenPitch(halfTone: number, fundamental: number, alter: number): string | null {
  const letter = NOTE_ENUM_LETTERS[fundamental], glyph = ALTER_GLYPH[Math.round(alter)];
  if (!letter || glyph === undefined) return null;
  return `${letter}${glyph}${Math.floor((halfTone - Math.round(alter) - fundamental) / 12)}`;
}
