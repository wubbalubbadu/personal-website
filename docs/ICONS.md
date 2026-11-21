# Icon inventory

Generated November 20, 2026 from the code (V1 plan, section 4: "no single list of every icon and where it is used").
It is a snapshot: rerun the search before relying on a "not found" line. Where a file is listed for an icon, it
names the icon in quotes and uses PracticeIcon; a common word (`next`, `tap`) may also match unrelated strings.

## 1. PracticeIcon (`components/PracticeIcon.tsx`)

The studio's line icons: 24×24 viewBox drawn at 22px, 1.7 stroke, round caps. Use these before drawing a new one.

| Name | Used in (app/flute-studio/…) |
|---|---|
| `delete` | exercises/ExercisesHub.tsx, exercises/scales/ScaleStudio.tsx, practice/DeadlineDialog.tsx, practice/PassagesList.tsx, practice/PracticeCard.tsx, practice/mock/page.tsx, practice/page.tsx, transfer/OfflineMusicCard.tsx, transfer/page.tsx, tricky-bits/TrickyBitsPage.tsx |
| `loop` | components/ScoreViewer.tsx |
| `zoom` | components/ScoreViewer.tsx |
| `plus` | practice/PracticeCard.tsx |
| `piano` | components/ScoreViewer.tsx |
| `metronome` | PracticeToolDock.tsx, components/FixedScoreViewer.tsx, components/KeyExerciseViewer.tsx, components/ScaleTemposPanel.tsx, components/ScoreViewer.tsx, components/TempoPill.tsx |
| `tuner` | PracticeToolDock.tsx, exercises/long-tones/TonePracticeReader.tsx |
| `mic` | exercises/long-tones/ToneMarks.tsx |
| `drone` | PracticeToolDock.tsx, components/ScoreViewer.tsx |
| `markup` | components/AnnotationLayer.tsx, components/FixedScoreViewer.tsx, components/PhoneMore.tsx, components/ScoreViewer.tsx |
| `fullscreen` | components/FixedScoreViewer.tsx, components/PhoneMore.tsx, components/ScoreViewer.tsx |
| `exitFullscreen` | components/FixedScoreViewer.tsx, components/PhoneMore.tsx, components/ScoreViewer.tsx |
| `close` | (none found) |
| `previous` | PracticeCalendar.tsx, components/FixedScoreViewer.tsx, components/ScoreViewer.tsx, components/TempoLadder.tsx, exercises/cookie-scales/page.tsx, music/[id]/page.tsx, tricky-bits/TrickyBitDialog.tsx |
| `next` | AccountMenu.tsx, PracticeCalendar.tsx, components/FixedScoreViewer.tsx, components/ScoreViewer.tsx, components/TempoLadder.tsx, exercises/cookie-scales/page.tsx, music/[id]/page.tsx, practice/mock/page.tsx, tricky-bits/TrickyBitDialog.tsx |
| `settings` | PracticeToolDock.tsx, components/KeyExerciseViewer.tsx, exercises/long-tones/LongToneStudio.tsx, exercises/scales/ScaleStudio.tsx |
| `gear` | (none found) |
| `view` | components/FixedScoreViewer.tsx, components/ScoreViewer.tsx |
| `bookmark` | components/ScoreViewer.tsx |
| `bookmarkFilled` | components/ScoreViewer.tsx |
| `more` | components/PhoneMore.tsx, tricky-bits/TrickyBitsPage.tsx |
| `tap` | AccountMenu.tsx, components/FixedScoreViewer.tsx, components/ScoreViewer.tsx |
| `record` | PracticeRecorder.tsx |
| `play` | PracticeClockButton.tsx, breathing/BreathingLab.tsx, components/FixedScoreViewer.tsx, components/KeyExerciseViewer.tsx, components/PracticeNotation.tsx, components/RecordingPlayback.tsx, components/ScaleTemposPanel.tsx, components/ScoreViewer.tsx, embouchure/Breathing.tsx, embouchure/page.tsx, practice/PracticeCard.tsx, practice/mock/page.tsx |
| `pause` | PracticeClockButton.tsx, components/PracticeNotation.tsx, components/RecordingPlayback.tsx, components/ScoreViewer.tsx, embouchure/Breathing.tsx, embouchure/page.tsx, practice/PracticeCard.tsx |
| `stop` | breathing/BreathingLab.tsx, components/FixedScoreViewer.tsx, components/ScaleTemposPanel.tsx, practice/PracticeCard.tsx |
| `undo` | components/AnnotationLayer.tsx |
| `redo` | components/AnnotationLayer.tsx |
| `saved` | transfer/page.tsx |
| `aids` | (none found) |
| `tempo` | components/KeyExerciseViewer.tsx, components/PhoneMore.tsx, components/ScaleTemposPanel.tsx, components/ScoreViewer.tsx |
| `print` | (none found) |
| `top` | components/FixedScoreViewer.tsx, components/ScoreViewer.tsx |
| `highlighter` | components/AnnotationLayer.tsx |
| `arrow` | components/AnnotationLayer.tsx |
| `eraser` | components/AnnotationLayer.tsx |
| `text` | PracticeToolDock.tsx, components/AnnotationLayer.tsx, components/ScoreViewer.tsx |
| `sticky` | components/AnnotationLayer.tsx |
| `select` | components/AnnotationLayer.tsx |
| `noteNames` | components/PassageGuide.tsx, components/ScoreViewer.tsx |
| `beatSticks` | components/PassageGuide.tsx, components/ScoreViewer.tsx |
| `sharp` | PracticeToolDock.tsx, components/PassageGuide.tsx, components/ScoreViewer.tsx |
| `fingeringKeys` | components/ScoreViewer.tsx |
| `termF` | components/ScoreViewer.tsx |
| `scale` | components/PassageGuide.tsx, components/ScoreViewer.tsx, exercises/cookie-scales/page.tsx, exercises/scales/ScaleStudio.tsx |
| `ladder` | components/ScoreViewer.tsx |

Not found by name: `close` (the × is `CloseButton`, its own SVG), `gear` (the header uses `GearIcon`), `aids`, `print`.
They may be unused; check before deleting.

## 2. Header icons (`components/HeaderIcons.tsx`)

| Icon | Used in |
|---|---|
| `GearIcon` | AccountMenu.tsx |
| `DownloadIcon` | components/ScoreViewer.tsx, exercises/scales/ScaleStudio.tsx |
| `PlusIcon` | components/ScoreViewer.tsx |
| `CheckIcon` | components/ScoreViewer.tsx, practice/mock/page.tsx |
| `ChevronIcon` | PracticeToolDock.tsx, components/ScoreViewer.tsx, exercises/scales/ScaleStudio.tsx, fingerings/NotePicker.tsx, transfer/page.tsx |
| `OfflineIcon`, `OfflineKeptIcon` | components/OfflineButton.tsx |

## 3. Other icon sets

- `components/SubdivisionIcon.tsx`: `SubdivisionIcon` (PracticeToolDock, ScoreViewer) and `ClickNoteIcon` (PracticeToolDock). Music glyphs, not line icons.
- `components/StudioItemIcon.tsx` and `components/StudioRowArt.tsx`: deleted Nov 20 late, nothing rendered them (rows draw no art now). Restore with `git checkout HEAD -- <file>` if wanted.
- `components/ResourceIcon.tsx`: only its name type is used (`learn-pages.ts`); the component itself is not rendered. Likely dead.

## 4. Inline one-off SVGs (not from a shared set)

Files with an `<svg>` of their own, most first. Most are illustrations (lessons, previews, the cat), which is fine.
The ones that are really UI icons and could move into PracticeIcon: `StudioNavigation.tsx`, `StudioRail.tsx`,
`PracticeClockButton.tsx`, `PracticeToolDock.tsx`, `components/StatusButton.tsx`, `components/RepPill.tsx`,
`components/BackChevron.tsx`, `components/CloseButton.tsx`, `music/page.tsx`, `music/MusicShelf.tsx`.

`components/AnnotationLayer.tsx` (4), `CookiePet.tsx` (3), `PracticeToolDock.tsx` (3), `theory/dots-and-ties/DotsTiesLesson.tsx` (3), `breathing/BreathingLab.tsx` (2), `components/TempoTrend.tsx` (2), `theory/rhythm/RhythmLesson.tsx` (2), `BreathingPreview.tsx` (1), `LearnPreviews.tsx` (1), `LongTonePreview.tsx` (1), `MusicPreview.tsx` (1), `PracticeClockButton.tsx` (1), `ScaleStudioPreview.tsx` (1), `StudioNavigation.tsx` (1), `StudioRail.tsx` (1), `ToolPreviews.tsx` (1), `components/BackChevron.tsx` (1), `components/CloseButton.tsx` (1), `components/ExerciseBook.tsx` (1), `components/FluteDiagram.tsx` (1), `components/RepPill.tsx` (1), `components/RhythmTap.tsx` (1), `components/ScoreViewer.tsx` (1), `components/StatusButton.tsx` (1), `components/TallySticks.tsx` (1), `components/TempoLadder.tsx` (1), `components/useScoreFollow.tsx` (1), `embouchure/Breathing.tsx` (1), `exercises/long-tones/TonePracticeReader.tsx` (1), `exercises/long-tones/ToneTrace.tsx` (1), `exercises/scales/notationGlyphs.tsx` (1), `music/MusicShelf.tsx` (1), `music/page.tsx` (1), `roadmap/page.tsx` (1), `theory/ClefCompare.tsx` (1), `theory/ClefTracing.tsx` (1), `theory/EngravedRow.tsx` (1), `theory/LedgerExplorer.tsx` (1), `theory/LessonDiagram.tsx` (1), `theory/NotePractice.tsx` (1), `theory/PianoKeys.tsx` (1), `theory/Staff.tsx` (1), `theory/accidentals/MatchNotes.tsx` (1), `theory/articulation/ArticulationLesson.tsx` (1), `theory/key-signatures/KeySignaturesLesson.tsx` (1), `theory/page.tsx` (1), `theory/rests/RestMatch.tsx` (1), `theory/rests/RestsLesson.tsx` (1), `theory/rhythm/DurationTree.tsx` (1), `theory/rhythm/NoteBuilder.tsx` (1)
