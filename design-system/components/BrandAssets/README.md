# BrandAssets
The brand finish, all derived from the four-circle mark so nothing needs an illustrator.

- **App icon:** the white mark on the logo orange (`brand`), 1024px source for iOS and Android, no wordmark. Android adaptive icons keep the mark inside the central 66%. The same four circles at every small size.
- **Splash:** the orange mark centred on the canvas while the app starts; no text and no progress indicator.
- **Empty-state illustrations:** No orders yet, No favourites, No results, Offline. Circles, rounded rectangles, the service-line tints, one ink outline and at most one orange accent; 200×150; no photographs or characters. Shown above the title on large empty screens; small lists keep the glyph well.
- **Service line icons:** one drawn icon and tint for each of the ten lines: Food (cutlery), Mart (bag), Send (paper plane), Assistant (parcel and document), Experts (person with a tick), Insurance (umbrella), Experiences (mountains and sun), Gift Packs (stacked gifts), Move (car with a box on the roof), Home (house with a key). SVG files are in `assets/ServiceIcons`; the app and Office read the same drawings from `packages/shared/src/design/service-line-art.ts`.
- **Uploading your own:** Office may replace an icon with an SVG or PNG: a 96×96 artboard, the glyph in the central 60%, one colour, transparent background. Removing the upload brings the drawn icon back.
- **Logo rules** are in `assets/Logos/README.md`.

The icon and splash files are drawn by `design-system/scripts/build-app-icons.mjs` (SVG in `design-system/assets/AppIcon/`, PNG in `mobile/assets/images/`). Run it after changing the mark or the brand colour, then rebuild the native apps.
