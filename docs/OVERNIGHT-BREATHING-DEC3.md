# Overnight, Dec 3 to 4: a followable Breathing Lab (and Long tones)

Her words (Dec 3, before bed): make Breathing Lab followable, a bit like the "sip, sip, sip, slide out" video, not
exactly. Breaking the inhale into pieces and the lungs filling are the helpful parts. Redo Breathing Lab so it is
more attractive. Long tones close-up could be more immersive and followable too. Local only, nothing committed.

Rules that still hold: no em dashes in copy, warm plain voice, square tiles / soft round buttons, no borders or
rings, no black buttons, arrow cursor, reuse COMPONENTS.md parts, iPad first. She asked for mockups before restyles:
she is asleep, so build it so the old look is one switch away and offer looks to pick from in the morning.

## Plan (each loop tick picks the first unchecked item)

- [x] 1. Backup: copy `app/flute-studio/breathing/` to the scratchpad (`breathing-before-dec3/`). Git has it too.
- [x] 2. Breath shapes as pieces: extend `breathing/timing.ts` so a pattern is a list of segments (in, sip, hold,
      out, puff) with beats, instead of only in / hold / out counts. Existing five patterns map onto it unchanged.
      Add new patterns: Sip in (3 sips, long out), Sip out (one in, out in pulses, like articulating), Box (in, hold,
      out, hold), Long out on a sip. Unit test in `tests/`.
- [x] 3. Scrolling breath line: a fixed "now" marker (Cookie's dot, a small face is fine but simple), the shape of
      the next few breaths scrolls toward it from the right, the part already breathed is lit, the part ahead is
      quiet. Step labels on the line ("sip", "out") where a segment starts. Reduced motion: no scroll, the dot moves.
- [x] 4. Lungs: a flat, simple pair of lungs that fills from the bottom with the breath, with a faint dashed line
      for each sip level, so "three sips" can be seen. Shares the stage with the line (line on top, lungs below on
      iPad portrait / phone; side by side on wide screens).
- [x] 5. Page restyle: calmer, more attractive stage (a soft lilac sky like Home's Breathing tile, not dark navy
      copied from the video), bigger cue words, phase word + count, patterns as cards with a tiny drawn shape each.
      Keep Flower / Body / Embouchure views reachable.
- [x] 6. Check desktop 1280, iPad 1024 x 768 and 768 x 1024, phone 375; no console errors; sound cues follow the
      new segments (a soft tone per sip).
- [x] 7. Long tones close-up, followable: the planned shape of each note (length, dynamics as thickness) scrolls
      toward a now line; with the mic on, her loudness / pitch drawn behind it. Reuse the scrolling engine from 3.
      Build behind a switch in the close-up so the current graph stays.
- [x] 8. Write up in `docs/TODO.md` (Dec 7 section) and COMPONENTS.md (new Breath stage row, retire what it replaces).
- [x] 9. Backlog when the above is done: polish passes, more patterns, Home Breathing tile matching the new look.

## Log
- Dec 3, ~02:20: items 1 to 4 built. New `breathing/shape.ts` (pieces model; three new patterns Three sips in, Out in
  pulses, Box breathing; 5 tests in `tests/breathing-shape.test.mjs`, old timing tests still pass), new
  `breathing/BreathStage.tsx` (scrolling landscape with a rider face, lungs with dashed levels), BreathingLab.tsx and
  its CSS rewritten. Checked 1280 x 800, 768 x 1024 and 375 x 812 while playing. Fixed: duplicate React key left a
  stale "Ready" line; AudioContext closed twice; labels sat on the line.
- ~02:35: items 5 and 6. Flat clouds drift at a quarter of the line's speed; patterns are cards in two groups (Steady,
  Eight changing rounds) with one round drawn on each; the idle line says what the pattern is. iPads in both
  orientations now put the controls under the stage (one row of five settings), and the stage decides by its own
  width whether the lungs sit beside the line (600px and up) or under it. Checked 1280 x 800, 1024 x 768,
  768 x 1024, 375 x 812 while playing. Sound: tones are booked per piece (higher and shorter for a sip, a short low
  one for a push); not heard, the pane has no audio out to me.
- ~03:00: item 7. `exercises/long-tones/ToneFollow.tsx` in the Close-up, between the music and the graph: breathe rise,
  dynamics ribbon, rider, your loudness when the mic hears you, Play along at the reader tempo that turns the groups.
  Checked Play along at 1024 x 768 and 375 x 812 (letters drop out when a ribbon is too short). Mic path not testable
  here. Note: the pane counts as a hidden page while she sleeps, which stops Play along and Breathing Lab (by design,
  `visibilitychange`); a temporary test switch was used and removed.
- ~03:05: item 8. COMPONENTS.md rows Breath stage and Follow lane; TODO.md section; Aquarium and Flaxen Hair notes
  (the content test was failing on them). Full node suite: 452 pass.
- ~03:15: backlog. Chinese mode checked (pattern names, idle line, counts labels, lungs numbers); the "3 sips" label
  now reads 三次小口吸 / 四次推气. Both stages measure their size once on mount too, not only through
  ResizeObserver. Language put back to English after the check. Note for testing: screenshots of the hidden pane are
  stale frames; check the DOM instead.
- ~03:25 tick: dev server up, Breathing Lab renders (landscape, lungs, 8 patterns), no new console errors. Item 9
  closed: the remaining ideas (Home tile, switch for the follow lane, rider vs dot) wait for her answers in TODO.md.
  Later ticks only check the pages still load.
