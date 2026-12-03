# VoorstelRanker

A static web app that helps a teacher rank student project proposals. The
teacher imports a CSV, compares two proposals at a time until the ranking is
complete, and exports the result. All data stays in the browser.

The app is plain HTML, CSS and JavaScript. There is no build step, no
dependency and no network request.

## Open the app

Double-click `index.html`, or open it in a browser (`File > Open File`).
It works directly from disk through `file://`; a server is not needed.

## Import a CSV

Choose a file or drop it anywhere in the window. The first row must contain
`name` (or `naam`) and `description` (or `beschrijving`); `ranking` and
`status` are optional and may be empty. Comma and semicolon separators are
detected automatically, and extra columns are kept for export.

A file is imported completely or not at all. Missing columns, empty names or
descriptions, malformed CSV and files with fewer than two proposals show an
error with the row number where relevant.

## Compare proposals

Press **Start** after an import. Two dossiers of equal size appear side by
side, each with the student's name and full description. A long description
scrolls inside its own dossier.

The mouse is a rubber stamp. Click anywhere on the better dossier to stamp
it at that spot: the stamp comes down, leaves a straight pixel **BETER**
imprint, and the next pair slides in (560 ms in total; instant with reduced
motion). Each dossier has an empty dashed square at the bottom as a natural
place to stamp, but a click anywhere counts.

With the keyboard, press **←** to stamp the left proposal and **→** for the
right one; the shortcuts are shown above the dossiers. Holding a key down
counts as one choice. You can also Tab to a dossier and press Enter or
Space. Every keyboard stamp plays the same animation and lands in the
dashed square. Tab also reaches each description, so ↑ and ↓ scroll it.

A mis-click is not final: **Ongedaan maken** (or Ctrl+Z, ⌘Z on a Mac)
removes the last stamp and shows that pair again, in the same positions.
It can be repeated back to the first comparison, and it also works from
the final ranking.

Above the dossiers a counter and a pixel progress bar show how far you
are, for example "34 gedaan, nog maximaal 77". The maximum is the worst
case for this number of proposals minus what you have done, so it only
goes down (undo puts one back). The ranking often finishes before the
worst case; the bar reaches 100% exactly when it is complete.
**Stempelgeluid** turns the synthesised stamp sound on or off; the choice is
remembered.

The only judgement is choosing one of the two proposals, until every
proposal is ranked. The import text is always shown as plain text, never as
HTML.

## Save and resume

Progress is saved in the browser's local storage when you press **Start**
and after every stamp: the proposals, the seed and your answers. Close the
tab whenever you like. When you open the app again, it offers **Verder
gaan** (continue where you were, or straight to the result if the ranking
was finished) or **Opnieuw beginnen**.

- Starting over, or importing a new file while there is progress, asks for
  confirmation first.
- **Wis gegevens** in the footer removes all stored student data from this
  browser. The sound setting is kept; it is not student data.
- If storage is blocked, full or holds unreadable data, the app still
  works, and a warning says that progress is not being saved.

## Final ranking

After the last comparison the **Eindrangschikking** replaces the dossiers
automatically. It lists every proposal from best (rank 1) to worst, with
the student's name and a description you can expand, and shows how many
comparisons were made. Ranks are always 1 to n, unique and without gaps.

## Export the ranking

**Download CSV** on the final ranking saves `<original-name>-ranking.csv`.
The file is made in the browser; nothing is uploaded.

- All original columns and values stay, in their original order.
- `ranking` is filled in (1 is best). A `status` column is renamed to
  `ranking`; if there is no ranking column, one is added.
- `points` is `n - ranking`, the number of proposals ranked lower. An
  existing `points` column is overwritten, otherwise one is added.
- Rows are sorted best first.
- Same delimiter as the imported file, UTF-8 with BOM, so Excel opens it
  correctly.
- Values starting with `=`, `+`, `-` or `@` get a leading `'`, so a
  spreadsheet shows them as text instead of running them as a formula.

## Run the tests

Open `tests/tests.html` in the browser. Each test shows **geslaagd** or
**mislukt**, and the summary at the top shows how many tests passed. The
tests cover the CSV parser and writer, the importer, the seeded shuffle, the
comparison limit, the ranking engine (every size from 2 to 100), the compare
flow, the final ranking, the CSV export (including importing an export
again), saving and loading progress, the keyboard shortcuts, undo, the
progress meter, and the session logic.

## Structure

```
.
├── index.html              # App entry page
├── css/
│   ├── reset.css           # Minimal browser reset
│   └── style.css           # Design tokens, layout and components
├── js/
│   ├── text.js             # All Dutch UI text, in one file
│   ├── csv.js              # CSV parser and writer (no DOM)
│   ├── ranking.js          # Merge-insertion ranking engine (no DOM)
│   ├── session.js          # Proposals, seed and answers (no DOM)
│   ├── importer.js         # CSV rows to validated proposals (no DOM)
│   ├── compare.js          # Next pair and answers for the compare screen (no DOM)
│   ├── result.js           # Final ranking rows and comparison count (no DOM)
│   ├── exporter.js         # Ranking to CSV text with ranking and points (no DOM)
│   ├── progress.js         # Save, load and clear progress in storage (no DOM)
│   ├── keys.js             # Arrow-key shortcuts and hold tracking (no DOM)
│   ├── meter.js            # Comparisons done and maximum remaining (no DOM)
│   ├── stamp.js            # Stamp animation timing (no DOM)
│   ├── preferences.js      # Remembered settings such as mute (no DOM)
│   ├── sound.js            # Stamp sound, synthesised with Web Audio
│   └── main.js             # DOM wiring for the app
├── tests/
│   ├── tests.html          # Test runner page
│   └── tests.js            # Plain JavaScript tests
├── examples/
│   └── proposals.csv       # Fictional proposals in the import format
└── assets/
    ├── fonts/
    ├── icons/
    └── images/
```

## Conventions

- **Classic scripts.** `index.html` loads every file with a plain
  `<script src="...">` tag. No ES modules, because browsers block those on
  `file://`.
- **One namespace.** Files share code through `window.Ranker`
  (`Ranker.csv`, `Ranker.ranking`, `Ranker.session`, `Ranker.importer`,
  `Ranker.compare`, `Ranker.text`).
- **Core is DOM-free.** CSV, importer, ranking, compare and session logic
  never read or write the DOM, so it can be tested without the app.
- **Text in one file.** All visible text is Dutch and lives in `js/text.js`.
  HTML uses `data-text` keys; code, comments and commits are English.
- **Safe rendering.** Imported data is rendered with `textContent`, never
  with `innerHTML`.
- **CSS.** BEM-style class names; colours, spacing and sizes come from the
  custom properties in `:root`. Visual and accessibility rules are in
  `STYLE.md` in the project root, next to `AGENTS.md`.
- **Formatting.** 2-space indentation, LF line endings (see
  `.editorconfig`).

## Assets and licences

The app uses no image, font or sound files, and nothing is loaded from the
network. Every visual and sound is original and made in this repository:

| Asset | Made with | Licence |
|---|---|---|
| Typewriter look | Local system monospace fonts (`css/style.css`) | No font files shipped |
| Rubber stamp, stamp cursor and stamp field | CSS shapes and an inline SVG cursor (`css/style.css`) | Original work for this project, no third-party content |
| "BETER" imprint | Original 5×7 pixel font, drawn as inline SVG (`css/style.css`) | Original work for this project, no third-party content |
| Stamp sound | Synthesised at runtime with the Web Audio API (`js/sound.js`) | Original work for this project, no third-party content |

Any asset added later must be original or openly licensed, and listed in
this table with its licence.

`examples/proposals.csv` contains fictional data only. Never commit real
student data.
