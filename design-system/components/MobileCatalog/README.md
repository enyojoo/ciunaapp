# MobileCatalog
Food and Mart homes as **two-column cards**, scoped by the **city** the shopper chose, not by an address. A store shows for a city when that city is one of its **service cities** (set by the seller); digital sellers show everywhere. The header pill shows the city; community chips narrow stores; each store card says how it gets orders to you: **Pickup**, **Delivery on request**, or both. Mart shows a two-column product grid with price first and a quick add that shows +N. Filters are community, how you get it (Pickup or Delivery request), and sort, with the result count on the button.

Pickup point and time, or a delivery address, are chosen later, per store, at checkout (`MobileFulfilment`). Own delivery with fees and estimates is planned for later, so store cards carry no fee or delivery time yet.

**Upgrade:** removes the address row and the Delivery or Pickup switch at browse level; those belong to the store and checkout.


**Updated to match the app.**
- Food and Mart share one layout: a row of round category icons, community chips, **Stores** (a sideways row of the compact store card, with All Stores), then **Products** (two-column grid, with All Products).
- Headers carry the title only. Food: city pill and cart. Mart: city pill and cart. The dark "N items · View cart · total" bar appears once the cart has items.
- Product card: picture with a round + (shows +N once in the cart), price first, name, then the store's avatar, name and tick pinned to the bottom of the card on a white panel so cards in a row line up. No Order button on the card; tap opens the product.
- Store card: 4:3 picture, the store logo overlapping its lower edge, name with verified tick, star and rating, and how it gets orders to you.
- Chip and category rows start at the page's left edge and scroll to the right.

**Filters, as built.** A **Filters** button sits under the community chips on Food and Mart (with a count when some are on). The sheet has How you get it (Any, Pickup, Delivery request) and Sort (Recommended, Top rated), and one button "Show N stores" with Reset. Community and city are chosen with the chips and the header pill, not in the sheet. Store cards carry no fee or delivery time until own delivery exists (the code for them stays dormant).

**Product card button.** The round button on the picture is a **+** that adds one. Once the item is in the cart it becomes a small stepper on the picture (**– 2 +**; minus at 1 removes the item, with no separate bin icon), so a product can be changed or removed without opening it. **Pay-any-amount products ("Pay from $x", "Set amount")** also show a **+**, but it opens the product page, because the amount is the customer's to set. Sold-out products show no button.

**Product page (Food, Mart, other services).** Gallery, title, price (with the stock line at the right), cue chips (Pickup, Usually within…), a **store row** (logo, name, tick, rating and city; opens the store), **About**, then **More from <store>**. The one action lives in a sticky bar: **Add to cart · price**; once it is in the cart, a stepper beside **View cart**; **Order** for pay-any-amount items; **Sold out** disabled. The floating cart bar is not shown on this page, because the sticky bar and the header cart button already carry the cart.

**More from <store or expert>** is one pattern on product and service pages: the heading, then a sideways row of the same cards as the catalogue (product card or service card, same width, same + / stepper), running to the screen edge.

**Button size follows the card.** The round + (and the stepper) are a compact 28px at about 200px of card width, shrinking to 70% on narrower cards, such as the "More from" row, so they never cover the picture.

**Category icons** sit in a tinted circle with a white ring and a soft shadow, so they stand out from the cream page instead of blending into it.
