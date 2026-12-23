# BrandAssets
The brand finish, all derived from the four-circle mark so nothing needs an illustrator.

- **App icon:** the white mark on the logo orange (`brand`), 1024px source for iOS and Android, no wordmark. Android adaptive icons keep the mark inside the central 66%. The same four circles at every small size.
- **Splash:** the orange mark centred on the canvas while the app starts; no text and no progress indicator.
- **Empty-state illustrations:** No orders yet, No favourites, No results, Offline. Circles, rounded rectangles, the service-line tints, one ink outline and at most one orange accent; 200×150; no photographs or characters. Shown above the title on large empty screens; small lists keep the glyph well.
- **Home tile artwork:** Office uploads `icon_url` (SVG or PNG): a 96×96 artboard, the glyph in the central 60%, one colour, transparent background. The app draws it on the tinted well; a missing upload falls back to the line glyph.
- **Logo rules** are in `assets/Logos/README.md`.

The source files (SVG for icon, splash and illustrations) are exported from this card when the build starts.
