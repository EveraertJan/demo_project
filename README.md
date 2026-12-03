# Demo Project

A minimal static website: plain HTML, CSS and JavaScript. No Node, no build step.

## Structure

```
.
├── index.html          # Entry page
├── css/
│   ├── reset.css       # Minimal browser reset
│   └── style.css       # Design tokens, base, layout, components
├── js/
│   ├── main.js         # Entry point (ES module)
│   └── modules/        # Feature modules, one per file
│       └── counter.js
└── assets/
    ├── images/
    ├── icons/
    └── fonts/
```

## Running locally

ES modules don't load over `file://`, so serve the folder with any static server:

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000. Alternatively use the VS Code **Live Server** extension.

## Conventions

- **Files and folders:** lowercase, kebab-case (`main-menu.js`, `hero-image.jpg`).
- **Visual style:** retro pixel look with Sonic Pi–inspired colours (near-black background, graphite panels, hot pink / orange / blue / green accents), pixel fonts ([Silkscreen](https://fonts.google.com/specimen/Silkscreen) for headings, [VT323](https://fonts.google.com/specimen/VT323) for body text) and notched pixel borders. All of it is driven by the tokens in `:root`; every border and offset is a multiple of `--px`.
- **CSS:** BEM-style class names (`block__element--modifier`); colours, spacing and sizes come from the custom properties in `:root`.
- **JS:** ES modules, `camelCase` for functions and variables; select elements via `data-*` attributes, not CSS classes.
- **HTML:** semantic elements (`header`, `nav`, `main`, `section`, `footer`) and accessible labels.
- **Formatting:** 2-space indentation, LF line endings (see `.editorconfig`).
