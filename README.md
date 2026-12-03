# VoorstelRanker

A static web app that helps a teacher rank student project proposals. The
teacher imports a CSV, compares two proposals at a time until the ranking is
complete, and exports the result. All data stays in the browser.

The app is plain HTML, CSS and JavaScript. There is no build step, no
dependency and no network request.

## Open the app

Double-click `index.html`, or open it in a browser (`File > Open File`).
It works directly from disk through `file://`; a server is not needed.

## Run the tests

Open `tests/tests.html` in the browser. Each test shows **geslaagd** or
**mislukt**, and the summary at the top shows how many tests passed. The
tests cover the CSV parser and writer, the seeded shuffle and the session
logic.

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
│   ├── ranking.js          # Seeded random and shuffle (no DOM)
│   ├── session.js          # Proposals, seed and answers (no DOM)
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
  (`Ranker.csv`, `Ranker.ranking`, `Ranker.session`, `Ranker.text`).
- **Core is DOM-free.** CSV, ranking and session logic never reads or writes
  the DOM, so it can be tested without the app.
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

The app currently uses no image, font or sound files: the typewriter look
comes from the local system monospace stack, so nothing is loaded from the
network. Any asset added later must be original or openly licensed, with its
licence listed in the repository.

`examples/proposals.csv` contains fictional data only. Never commit real
student data.
