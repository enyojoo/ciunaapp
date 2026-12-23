# ProductCard, StoreCard, ExpertCard
Object cards are the only cards. They sit on `shadow-raised` with no border.

- **ProductCard:** 4:3 image, **price first and bold**, optional old price, title, vendor in muted text, a round quick-add button that becomes an orange **+N** once added (`+2`, `+10`, `+120`; the pill grows with the digits, so double and triple figures never clip). Tapping it again opens the stepper. **One size and inset everywhere:** the add button is 32px and sits 8px from the image's bottom-right corner, on product cards and on Food menu-row thumbnails alike. Fixes today's cards that show "Pickup" and no price.
- **StoreCard:** 16:9 cover, logo badge overlapping, name with verified mark, meta line `★ 4.8` and how it gets orders to you (Pickup, Delivery on request), optional promo tag. No fee or delivery time until own delivery exists.
- **ExpertCard:** monogram or photo, verified dot, specialty and languages, rating and sessions, next availability as green text. One tap target for the whole card, no per-card "Book" button.
- **Missing media** gets a designed fallback: a service-line tint with a category glyph, never "No image" text or an orange gradient.
