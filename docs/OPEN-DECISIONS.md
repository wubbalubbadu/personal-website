# Open decisions, waiting on Haylie

Collected Nov 6, 2026 from `docs/TODO.md` and the notes in `docs/.applied-patches/*.md`. Each line names its source, so you can open the detail. Priority is a suggestion: **High** means it blocks other work or you notice it every session; **Medium** means it's visible but not blocking; **Low** is tidy-up.

Not in here: real-device checks (TODO section 1). Those need you with an iPad and a flute, but they're tests, not decisions.

## 1. Direction (decide these first, other items wait on them)

| # | Decision | Priority | Source |
|---|---|---|---|
| 1 | **Studio home:** 2x2 look A, B or C, the middle path, or keep cards. Then: Tools or Learn as the fourth square, and whether returning players see their own pieces under each square | High | `home-2x2-notes.md`, lab NOTES, TODO §4 |
| 2 | **Studio UI rework** beyond the home (card system, layout, visual language). Needs a planning session with you, not a worker | High | TODO §4 |
| 3 | **Landing page:** Cat host (`/lab/home-1`) or the 3D handheld (`/lab/handheld-3d`), and approve the Cat host copy before it replaces the live home | High | TODO "build sprint", `LAB-STATUS.md` |
| 4 | **3D handheld cartridges:** each plays a mini demo, or drop them. Plus one pick each for hologram look, power-on and click sound | Medium | TODO "3D handheld" |
| 5 | **Phone navigation:** still undecided. Several phone fixes wait on it: 32px header icons, the running clock not fitting at 375, "Learn" cut to "Lear" at 320 | Medium | r6-phone, k-breathing, TODO phone pass |

## 2. Colour and selected states

| # | Decision | Priority | Source |
|---|---|---|---|
| 6 | **[checked Nov 20: done]** Every pressed state's final rule is the selected purple now (tools panel play and drone keys, close-up chips, display rows); the tendency switch is a View switch; the pitch close-up's blue is pitch, kept. **Make every "selected" state purple?** Currently green in the tools panel (drone notes, Accent), dark in Breathing Lab's pattern card and the tendency switch, light blue in the pitch close-up (maybe deliberate: blue is pitch) | Medium | r4-controls #2, r2-tools, r3-pitch-rhythm |
| 7 | **[stale Nov 20]** The Library uses the quiet dot-and-word chips with no All (COMPONENTS Tag chips). **Library tag chips:** filled, weight 560, dark "All", versus COMPONENTS.md's quiet chips with no All | Medium | r4-controls #3 |
| 8 | **[stale Nov 20]** Each row has one round status button now (no grey capsules); the list filter chips are tinted pills. **Library status chips on phone** (grey capsule with dot) stand out. Find a cleaner look, not black and not plain white | Low | TODO phone pass |
| 9 | **[built Nov 20, swappable]** All converted to the slate action button with an ink label: lesson Next (was solid green on desktop), recorder Save (both), Scale Studio save, Private music, the tools launcher, the close-up rhythm Start, the clock's primary. Undo: the Nov 20 lines in the diff. **Old soft green buttons** (recorder Save, lesson Next, roadmap Mark, Rhythm Start, My Studio clock, Scale Studio Customize and Play): convert each when its page is next touched? | Medium | r4-controls #4 |
| 10 | **[stale Nov 20]** Language has been a View switch since Nov 17; its chosen segment now uses the shared ring. **Gear menu chosen language:** purple fill wins, but another rule says "tick only" and no tick is drawn. Which one is meant? | Low | h3-transfer #2 |
| 11 | **[stale Nov 20]** No accompaniment trash exists now, and no studio hover turns red. **Accompaniment trash turns red on hover** (the studio's trash only does that when armed) | Low | r4-controls #6 |

## 3. Size and layout

| # | Decision | Priority | Source |
|---|---|---|---|
| 12 | **[Nov 20: cleaned, still your call]** Six were left (`600 13px/1 inherit` and the like in rep-pill, tempo-pill, scale-book and fingerings CSS). They never applied, so they were deleted with no visible change. Want those controls bigger and bolder? Add a valid `font-size`/`font-weight` there. **Invalid `font:` shorthands in 9 places** have always rendered small (12px / 500). Fixing them makes tempo and rep pills, Library chips and others bigger and bolder, which is a visible change | Medium | r4-controls #1 |
| 13 | **[built Nov 20, swappable]** They had shrunk to 26px. On touch screens wider than a phone they are now 34px; desktop and phones keep 26px (block at the end of `studio-shell.css`). Not seen on a real iPad. **Reader and Scale Studio tempo − and +** are 34px wide, locked by old `!important` rules. Widening needs another `!important` or a cleanup of those layers | Low | r1-landscape, r4 #5, m3 #3 |
| 14 | **[checked Nov 20: no change suggested]** The cells are not buttons (no tap action, only a hover title), so the 44px tap-target rule does not apply, and 36px was the smaller size you picked. Reopen if they should open a detail on tap. **Pitch map cells** are 36px (under 44). They would fit at 44px in portrait | Medium | r8-tendency |
| 15 | **"Your studio" on the home** is two screens down on iPad. Move it up? (Folds into decision 1) | Medium | h1-home-ipad #1 |
| 16 | **[built Nov 20, swappable]** List stops at 760px (one line in `music/books/book.css`). **Book list in landscape** spans the full window, so the done tick is about 1100px from the title. Cap the width around 760px? | Low | r7-books |
| 17 | **[built Nov 20, swappable]** Two lists share the row above 760px; one list alone keeps its one-column width (one line in `practice/practice-page.css`). **My Studio lists** (Want to learn, Learned, Recently opened) keep an empty column when one list is empty | Low | h2-mystudio #1 |
| 18 | **[built Nov 20, swappable]** Side by side they end level (one line in `transfer/transfer.css`). **Send and Receive cards** on Sync devices have uneven heights | Low | h3-transfer #1 |
| 19 | **[stale Nov 20]** The phone Theory home is a two-column tile grid now, words above the drawing in each tile. **Phone Theory home:** drawing above the words (twice as wide) instead of a left column | Low | e2-learn-phone |
| 20 | **[stale Nov 20]** Grouped into Presets, Scale, Form, Range, Style, Page layout (V1-PLAN phone list). **Customize scales panel on phone:** many buttons without clear grouping | Medium | TODO phone pass |
| 21 | **[Nov 20 late: done]** Rhythm drills now has a page title (DetailHeader, same place as the Technique map's: 24px in, 86px down) and its column starts on the studio's left edge; the Tools tiles are all 173px tall now. **[Nov 20]** Rhythm drills and Tools parts are stale (no page title; four equal tiles). Book numbers are now named with their book everywhere on Home, with the composer's surname where there is no composer line (`fullTitle()` in content/music-library.ts). Smaller items: Rhythm drills title 30px vs 36px elsewhere; Tools 2x2 Drone card 22px taller than needed; "Op. 33, Book 1 No. 6" without composer | Low | r4 #7, h1 #2 and #3 |

## 4. Reader and keyboard

| # | Decision | Priority | Source |
|---|---|---|---|
| 22 | **[built Nov 20, swappable]** Record before Listen at every width, the page order, so Tab matches what you see; Listen now sits beside the tempo pill (one value in `reader-workspace.css`). **Listen and Record swap places by width**, so Tab order is wrong on one of them. Pick one visual order for all widths | Medium | m3-reader-ipad #1, ipad-pass #1 |
| 23 | **[fixed Nov 19]** **Set `<html lang>` from the language setting** so VoiceOver reads Chinese with a Chinese voice. One line in the shared layout | Medium | m3-reader-ipad #2 |
| 24 | **Keyboard bar selection** (a bar cursor with arrows) for Play range, close-up and tricky bits. This is a feature, not polish | Low | m-reader-keys |
| 25 | **[stale Nov 19: fits at 375]** **Phone Köhler reader header** is 13px too wide (gear past the edge at 375) | High (phone) | ipad-pass #2 |

## 5. Theory lessons (principles check)

| # | Decision | Priority | Source |
|---|---|---|---|
| 26 | **[built Nov 20, swappable]** Yes: written into principle 12 in `theory/LESSONS.md` (one sentence to delete to undo). Does a single picker count as one control? If yes, write it into principle 12, and five steps stop breaking it | Low | e3 #5 |
| 27 | **[built Nov 20, swappable]** Narration is the length idea the task tests; the hang / sit position is Cookie's tip. Lesson 6 step 2 teaches position and length at once | Medium | e3 #6 |
| 28 | **[built Nov 20, swappable]** No timers: opens on middle C, moves only with the slider. Free play now says higher on the staff sounds higher. Lesson 1 step 9 changes by itself on a timer. Lesson 1 step 12 "Free play" has no idea attached | Low | e3 #7, #8 |
| 29 | **[built Nov 20, swappable]** "half a beat, written 0.5". "0.5 beat" or "halfway through a beat" in lesson 7 | Low | e3 #9 |
| 30 | **[done Nov 20]** LESSONS.md rows 3 and 7 now follow the built steps, and 5 to 8 are marked built. Still yours: whether `/theory/articulation` (retired lesson 9, unlinked) should be deleted. Update the course map where it drifted (lessons 3 and 7) | Low | e3 |

## 6. Behaviour found by tests (bugs with a suggested fix; say go)

| # | Decision | Priority | Source |
|---|---|---|---|
| 31 | **[fixed Nov 19]** **Transposing a piece with a hand-set drone can crash the drone** (E♯, B♯, C♭, F♭ have no frequency). Reachable today on Daphnis | High | t-tests finding 5 |
| 32 | **[fixed Nov 19]** Melodic minor in "Low B to high D" goes below the flute's range (C and D melodic minor reach B♭3) | Medium | t-tests finding 3 |
| 33 | **[fixed Nov 20]** A narrow custom range can let one note outside it (tonic above the range: the run now opens on the top note it can reach). Nov 20 late: a range with no note of the scale in it now gives an empty run (the key drops out of the book) instead of a stray note | Low | t-tests finding 4 |
| 34 | **[fixed Nov 20]** rit./accel. in a "2+2+3/8" bar lands at the bar's end | Low | t-tests finding 1 |
| 35 | **[fixed Nov 20]** Nothing read the flag any more (the animated hub treatment is gone), so the field, its comment and the three flags are removed. Three exercises are "featured" though the type says keep it to one. Change the data or the comment? | Low | t-tests finding 2 |
| 36 | Pinned on purpose, confirm they're what you want: empty hand-set drone means no drone; transfer ties go to the imported code; no flute-range cap on interval forms | Low | t-tests "pinned" |

## 7. Features waiting on a rule or a design

| # | Decision | Priority | Source |
|---|---|---|---|
| 37 | **[stale Nov 20]** Already built: `wordTempo` in `lib/scoreTempo.ts` follows TEMPO-RULE.md (glossary ranges, qualifiers, Tempo I, a tempo). **Tempo word without a metronome mark** (Moderato, Allegro): which speed range per word | Medium | TODO §3 |
| 38 | **Personal settings:** what is remembered globally, per saved set, per exercise | Medium | TODO §3 |
| 39 | **Auto-logging practice:** rules for idle time and a tab left open | Low | TODO §4 |
| 40 | **Sign-in and sync,** which also unblocks a Recordings list in My Studio | Low | TODO §4 |
| 41 | **Composer cards for pop, K-pop and folk:** yes or no. (Nov 20: four pop songs got a piece note instead, which shows in the same card without a composer bio; no artist bios were added.) | Low | TODO §4 |
| 42 | **Advanced metronome** (click note, accents, silent beats) and rhythm sticks every eighth | Low | TODO metronome ideas |
| 43 | **Paused experiments:** sight-reading, blind intonation, warm-up melodies, breath budget, markup manager, overtone playground, memory mode, interval X-ray, piece recommender. Which, if any, come back | Low | TODO build sprint |
| 44 | **PDF excerpts load ScoreViewer anyway** (85 KB). Lazy loading risks a blank flash; try on a real iPad first? | Medium | q2-perf #1 |
| 45 | **[fixed Nov 20 for every page: build plugin in vite.config.ts, check before deploying]** **404s for five CSS-only modules on every studio page** (vinext quirk). Worth a look before launch | Medium | q2-perf #2 |
| 46 | **[stale Nov 20]** The Library chip and row tags read "Orchestral excerpts" again (`tagName` in content/music-library.ts). **"Orchestral excerpts" became "Excerpts"** in the Library chips. Keep it, or undo (one string)? | Low | q1-density |


### Added November 20 (unattended run)

| # | Decision | Priority | Source |
|---|---|---|---|
| 47 | **[built Nov 20, swappable]** Every `#85868e` in the studio's CSS (122 spots, 39 files) is now `#6b6d76`: 5.2:1 on white, about 4.5:1 on the slate and lilac tints. The last digit is one off the suggested `#6b6d75` on purpose (looks the same) so undoing it is one find-and-replace of `#6b6d76` back to `#85868e`. Docs and the lab articulation page left alone. On My Studio the change is subtle. Not changed: `#9a9ba2` counts (2.8:1). **Grey meta text is below the contrast guideline.** `#85868e` (composer lines, "Where you left off", counts, "Up next") is 3.6:1 on white and 3.2:1 on the slate and lilac tints; small text should reach 4.5:1. It appears about 120 times across the studio's CSS (99 text spots on 8 pages). `#6b6d75` reaches 5.2:1 on white and 4.5:1 on slate and lilac, and is already used for the transfer intro. A one-colour swap, but it darkens every secondary line, so it wants a quick before/after first. Also lighter: `#9a9ba2` counts on My Studio (2.8:1). | Medium | contrast scan Nov 20 |
| 48 | **Slurs carried across a line break get lifted badly** (found Nov 20 late, not changed). On Reichert No. 2 the slur lift tilts a carried-over slur through the 8va bracket and pushes whole-line slurs into the gap between systems. Tried Nov 20 late and rolled back: moving the loose end half as far still tilts through the bracket and still droops into the gap (and the "whole line" slurs end on a note, so they are not both-ends-free). The cause is OSMD's own shape for a carried-over slur; shifting can't fix it. Real fix: redraw a slur with a loose end as a new arc (start at the height of the first note under it, clear the notes, stay under any 8va bracket). A design and build job for a session with you, checked on Reichert 2 bars 6 to 9 and 94 to 98 and the Arnold bars | Medium | TODO Nov 19 night, slur record |
| 49 | **[built Nov 20, swappable]** All slate now; undo by swapping `#edf1f5` / `#e2e8ef` back to `#f3f0e9` / `#ebe6db` in `lesson-shell.css` and `rhythm.css` lines 22 to 23. **Lesson buttons: cream or slate?** Lesson controls use the theory folder's cream (`#f3f0e9`); lesson Next became slate tonight (decision 9), so both show on one screen. Suggested: slate for all, matching the studio rule (one value in `lesson-shell.css` and `rhythm.css`) | Low | TODO Nov 19 night |

## Suggested order

1. Decisions 1 to 3 in one sitting (home, UI rework scope, landing). Many layout items in section 3 depend on them.
2. Say go on 31 (drone crash) and 25 (phone Köhler header). They're bugs, not taste.
3. Decision 6 (purple everywhere) and 12 (font shorthands), with a quick before/after.
4. The rest as each page is next touched.
