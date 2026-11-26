import { toneSummary, type ToneAttempt } from './toneSession';
import { storedReadable } from './storeGuard';

/**
 * What's kept of a measured note once the session ends: a few numbers, not
 * the trace. A trace is thousands of frames; this is ~100 bytes, so years of
 * practice fit in localStorage. The trace stays in memory for the session.
 */
/**
 * `center` is how the note ended up (the last take); `first` is the first try
 * that session, present only when the note was played again. First tries show
 * your instinct, finals show what you can do: keeping both means a corrected
 * note is never held against you, and your habits still show.
 */
/** `held`: the note was one you hold (a held note, or the last of a long-tone group), so its length counts toward your usual hold (Nov 25). */
export type PitchRecord = { at: number; pitch: string; midi: number; ms: number; center: number; drift: number; exercise: string; first?: number; held?: 1 };

const KEY = 'cookie:pitch-history';
/** For clearing one month from Sync devices (lib/historyMonths.ts). */
export const PITCH_HISTORY_KEY = KEY;
const LIMIT = 6000;
export const PITCH_UPDATED = 'cookie:pitch-updated';
/** Beyond this, a note reads as off. Same line the live grade uses. */
export const OFF_CENTS = 10;
/** Only notes held at least this long can show an ending drop. */
export const LONG_NOTE_MS = 1500;
/** A long tone worth the name. The report nudges toward it. */
export const HOLD_GOAL_MS = 10000;

const isRecord = (r: unknown): r is PitchRecord => {
  if (!r || typeof r !== 'object') return false;
  const v = r as Record<string, unknown>;
  return typeof v.pitch === 'string' && ['at', 'midi', 'ms', 'center', 'drift'].every(k => Number.isFinite(v[k]));
};
/** Saved notes, keeping only whole records: one damaged entry used to take down the tendency map on My Studio (Nov 26). */
export function parsePitchHistory(text: string | null): PitchRecord[] {
  try { const saved: unknown = JSON.parse(text ?? '[]'); return Array.isArray(saved) ? saved.filter(isRecord) : []; } catch { return []; }
}
export function readPitchHistory(): PitchRecord[] {
  try { return parsePitchHistory(localStorage.getItem(KEY)); } catch { return []; }
}
export function appendPitchHistory(records: PitchRecord[]) {
  if (!records.length || !storedReadable(KEY, 'list')) return;
  try { localStorage.setItem(KEY, JSON.stringify([...readPitchHistory(), ...records].slice(-LIMIT))); } catch { /* quota or private mode: the report still shows */ }
  window.dispatchEvent(new Event(PITCH_UPDATED));
}
/** Clear only measured pitch history; practice time and saved tests stay intact. */
export function clearPitchHistory(): boolean {
  // The saved traces (lib/pitchTraces.ts) are pitch history too. Named here rather than imported, so this file stays
  // loadable on its own.
  try { localStorage.removeItem(KEY); localStorage.removeItem('cookie:pitch-traces:v1'); } catch { return false; }
  window.dispatchEvent(new Event(PITCH_UPDATED));
  return true;
}
/** Unreliable notes (too short, too patchy) are left out: they would teach the map noise. */
export function recordsFromAttempts(attempts: ToneAttempt[], exercise: string, at = Date.now(), firstTry?: (targetId: number) => ToneAttempt | undefined, held?: (targetId: number) => boolean): PitchRecord[] {
  return attempts.flatMap(a => {
    const s = toneSummary(a);
    if (!s.reliable) return [];
    const earlier = firstTry?.(a.target.id), e = earlier && toneSummary(earlier);
    return [{ at, pitch: a.target.pitch, midi: a.target.midi, ms: Math.round(s.duration), center: Math.round(s.center), drift: Math.round(s.drift), exercise, ...(e?.reliable ? { first: Math.round(e.center) } : {}), ...(held?.(a.target.id) ? { held: 1 as const } : {}) }];
  });
}

const median = (values: number[]) => {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b), mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};
const endingDrops = (r: PitchRecord) => r.ms >= LONG_NOTE_MS && r.drift < -OFF_CENTS && Math.abs(r.drift) > Math.abs(r.center);

export type PitchReport = { notes: number; needWork: number; longNotes: number; endingDrops: number; medianHoldMs: number; worst: PitchRecord[] };
/** The card shown when Pitch closes: this session only. */
export function sessionReport(records: PitchRecord[]): PitchReport {
  const long = records.filter(r => r.ms >= LONG_NOTE_MS);
  const off = records.filter(r => Math.abs(r.center) > OFF_CENTS || endingDrops(r));
  const size = (r: PitchRecord) => Math.max(Math.abs(r.center), endingDrops(r) ? Math.abs(r.drift) : 0);
  return { notes: records.length, needWork: off.length, longNotes: long.length, endingDrops: long.filter(endingDrops).length,
    // Held notes when there are any: passing notes in a group are short on purpose.
    medianHoldMs: median((records.some(r => r.held) ? records.filter(r => r.held) : records).map(r => r.ms)), worst: [...off].sort((a, b) => size(b) - size(a)).slice(0, 3) };
}

/** Only recent readings count, so a habit you have fixed stops following you around. */
export const RECENT_PER_NOTE = 8;
export type NoteTendency = { midi: number; pitch: string; count: number; instinct: number; final: number; instinctFlat: number; instinctSharp: number; finalFlat: number; finalSharp: number };
/**
 * Per written note, over its most recent readings: which way your first try
 * leans (instinct), and where you ended up (final). A note you always fix
 * leans in `instinct` but not in `final`.
 */
export function noteTendencies(records: PitchRecord[]): Map<number, NoteTendency> {
  const byMidi = new Map<number, PitchRecord[]>();
  for (const r of records) byMidi.set(r.midi, [...(byMidi.get(r.midi) ?? []), r]);
  const share = (values: number[], test: (v: number) => boolean) => values.filter(test).length / values.length;
  return new Map([...byMidi].map(([midi, all]) => {
    const rs = all.slice(-RECENT_PER_NOTE), instinct = rs.map(r => r.first ?? r.center), final = rs.map(r => r.center);
    return [midi, { midi, pitch: rs.at(-1)!.pitch, count: rs.length, instinct: Math.round(median(instinct)), final: Math.round(median(final)),
      instinctFlat: share(instinct, v => v < -OFF_CENTS), instinctSharp: share(instinct, v => v > OFF_CENTS),
      finalFlat: share(final, v => v < -OFF_CENTS), finalSharp: share(final, v => v > OFF_CENTS) }];
  }));
}
const leans = (flat: number, sharp: number, share: number) => Math.max(flat, sharp) >= share;
/**
 * Still off after trying again: seen enough to trust (3+), and the final
 * result leans the same way most of the time. A note that is sometimes flat
 * and sometimes sharp is inconsistent, not biased — a different problem.
 */
export function focusNotes(tendencies: Map<number, NoteTendency>, minCount = 3, share = .6) {
  return [...tendencies.values()].filter(t => t.count >= minCount && leans(t.finalFlat, t.finalSharp, share))
    .sort((a, b) => Math.abs(b.final) - Math.abs(a.final));
}
/** Your first try leans, but you bring it in: a habit worth knowing, not a mistake. */
export function correctedNotes(tendencies: Map<number, NoteTendency>, minCount = 3, share = .6) {
  return [...tendencies.values()].filter(t => t.count >= minCount && leans(t.instinctFlat, t.instinctSharp, share) && !leans(t.finalFlat, t.finalSharp, share))
    .sort((a, b) => Math.abs(b.instinct) - Math.abs(a.instinct));
}
export function habits(records: PitchRecord[]) {
  const long = records.filter(r => r.ms >= LONG_NOTE_MS);
  return { longNotes: long.length, endingDropShare: long.length ? long.filter(endingDrops).length / long.length : 0, medianHoldMs: median(records.map(r => r.ms)), sessions: new Set(records.map(r => r.at)).size };
}

/** How many recent held notes your usual hold is taken from. */
export const RECENT_HOLDS = 20;
/**
 * Your usual and best hold (Nov 25), from held notes only: the median of the last 20 is "usual" once there are 3,
 * so one great or one cut-short note doesn't move it; best is the longest ever. Milliseconds: the reader shows them
 * in beats at whatever tempo is set.
 */
export function holdStats(records: PitchRecord[]): { usualMs: number | null; bestMs: number | null; count: number } {
  const held = records.filter(r => r.held);
  if (!held.length) return { usualMs: null, bestMs: null, count: 0 };
  const recent = held.slice(-RECENT_HOLDS).map(r => r.ms);
  return { usualMs: recent.length >= 3 ? median(recent) : null, bestMs: Math.max(...held.map(r => r.ms)), count: held.length };
}

/** How many sessions the hold trend on the Practice page shows. */
export const HOLD_TREND_SESSIONS = 12;
/**
 * Your hold, session by session (Nov 25): the median held note of each of your last 12 sessions that had any,
 * oldest first. A session is one save (records share their `at`). Feeds the little bars under "You typically hold".
 */
export function holdTrend(records: PitchRecord[]): { at: number; ms: number }[] {
  const sessions = new Map<number, number[]>();
  for (const r of records) if (r.held) sessions.set(r.at, [...(sessions.get(r.at) ?? []), r.ms]);
  return [...sessions].sort((a, b) => a[0] - b[0]).slice(-HOLD_TREND_SESSIONS).map(([at, ms]) => ({ at, ms: median(ms) }));
}
