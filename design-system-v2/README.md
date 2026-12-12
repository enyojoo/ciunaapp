# Ciuna Design System v2 (source)

`project/` is exactly what is published as the Ciuna Design System artifact. Everything else here is local tooling.

## See it locally

```bash
python3 build-viewer.py                 # regenerates tokens.css and cards.json
python3 -m http.server 4871             # run from this folder
```

Open http://localhost:4871/viewer.html. The sidebar lists Tokens (colour, type, spacing), every component and screen card grouped as in the design system, and the guides. Search filters cards. Previews load React from unpkg and Onest from Google Fonts, so you need a network connection.

## Files

- `project/tokens.json` is the source of truth. `tokens.css`, `cards.json` and the viewer read it.
- `project/components/bundle.js`, `bundle.css` are the reference React kit (`window.Ciuna`).
- `project/components/<Name>/preview.html` + `README.md` are one card each.
- `project/guides/` has the written guides, including `70-coverage.md`, the checklist of what is designed.
