# MobileCart
The cart is a **bottom sheet over the store**, opened from the floating "View cart" bar. It suits a cart that usually holds one store's few items: the store stays visible, adding more is one tap back, and it is the fastest route to checkout. Checkout is where the full screen begins (`MobileCheckout`, `MobileFulfilment`).

- **Detents:** medium for one to three lines, drag up to large for more; on web it is a centred dialog capped at 480px.
- **Rows:** 56px thumbnail, title, unit price, small stepper, line total on the right. The stepper at 1 shows ×, which removes; swiping a row reveals **Remove** (a red trash on every line is too alarming).
- **Totals:** subtotal only. Pickup or a delivery request is chosen at checkout, so the sheet never shows a total that will change.
- **Sold-out or changed item:** a warning note naming the item; Remove clears it and Go to checkout comes back.
- **Closed store:** says when it opens and keeps the cart.
- **Empty:** a glyph, one sentence and one action back to the menu.
- **Single store:** one cart per store; adding from another store asks before replacing the current cart.

**Upgrade:** the current app has this as a full screen (`hub/[slug]/cart`). If a cart grows beyond about eight lines or the person arrives from a deep link, the same content opens as a full screen.

**As built.** The cart route opens as a sheet (system form sheet with detents on iOS and Android, a centred dialog on web): store name under the title, rows with a 56px thumbnail, a small pill stepper that shows × at 1 (it removes), swipe to Remove, a Subtotal line only, a sold-out note naming the item with a Remove button, the closed-store note, and a pinned **Go to checkout** with Add more beneath. An empty cart shows the glyph, one sentence and one action.

**Also built.** The button names the total ("Go to checkout · ₽1,340") unless checkout is blocked; a line under Subtotal says pickup or a delivery request is chosen at checkout; the closed-store note is a notice that ends "You can keep your cart."

**As built (additions).** Removing a line shows an Undo toast. The cart shows a subtotal with the minimum-order note for delivery, and the floating cart bar shows the item count, View cart and the total together (each shrinks before it wraps).
