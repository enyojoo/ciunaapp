# MobileMarket
**Store pages** (the discovery homes are in `MobileCatalog`). A Food storefront uses a transparent header over the cover, sticky categories and **menu rows** (title, two lines, then price with the + at the end of its line, and a clean 96px photo), each a white card 12px apart, because dishes need descriptions. A Mart storefront uses the same header, meta and cart bar but a **two-column product grid** with price first and quick add. Product opens as a sheet with a sticky Add bar. Both share the floating cart bar and hide the tab bar.

**Upgrade:** price is first on every product card, no tab bar inside flows, designed fallbacks for missing images.

**Store facts.** One card under the header: the store's words, **Speaks** (the languages the seller serves customers in) and the minimum order. Pickup place, hours and notes fold behind "Pickup and store details", so products start on the first screen.

**The + control.** A dark glyph and an orange count: white, 24px, on a grid card's photo corner; soft grey, 28px, at the end of a menu card's price line. It becomes "− 2 +" in the same place; the + never moves.

**As built.** Phones: the header is clear over the cover and turns solid with the store name on scroll, and the category chips stay under it. Food uses menu rows; Mart uses the two-column grid. Desktop keeps the plain bar beside the cart panel. **Decided:** the product opens as a full page rather than a sheet, so it has its own link and room for options and reviews. The order note is asked at checkout.
