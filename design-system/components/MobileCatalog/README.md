# MobileCatalog
Food and Mart homes as **two-column cards**, scoped by the **city** the shopper chose, not by an address. A store shows for a city when that city is one of its **service cities** (set by the seller); digital sellers show everywhere. The header pill shows the city; the community pill beside it narrows stores; each store card says how it gets orders to you: **Pickup**, **Delivery on request**, or both. Mart shows a two-column product grid with price first and a quick add that shows +N. Filters are community, how you get it (Pickup or Delivery request), and sort, with the result count on the button.

Pickup point and time, or a delivery address, are chosen later, per store, at checkout (`MobileFulfilment`). Own delivery with fees and estimates is planned for later, so store cards carry no fee or delivery time yet.

**Upgrade:** removes the address row and the Delivery or Pickup switch at browse level; those belong to the store and checkout.


**Updated to match the app.**
- Food and Mart share one layout: a row of round category icons, **Stores** (a sideways row of the compact store card, with All Stores), then **Products** (two-column grid, with All Products).
- Headers carry the title only. Food: city pill and cart. Mart: city pill and cart. The dark "N items · View cart · total" bar appears once the cart has items.
- Product card: picture with a round + (a small **– 2 +** while in the cart), price first, name, then the store's avatar, name and tick pinned to the bottom of the card on a white panel so cards in a row line up. No Order button on the card; tap opens the product.
- Store card: 4:3 picture, the store logo overlapping its lower edge, name with verified tick, star and rating, and how it gets orders to you.
- Chip and category rows start at the page's left edge and scroll to the right.

**Filters, as built.** A **Filters** button sits under the category icons on Food and Mart (with a count when some are on). The sheet has How you get it (Any, Pickup, Delivery request) and Sort (Recommended, Top rated), and one button "Show N stores" with Reset. Community and city are chosen with the two header pills, not in the sheet. Store cards carry no fee or delivery time until own delivery exists (the code for them stays dormant).

**Product card button.** The round button on the picture is a **+** that adds one. Once the item is in the cart it becomes a small stepper on the picture (**– 2 +**; minus at 1 removes the item, with no separate bin icon), so a product can be changed or removed without opening it. **Pay-any-amount products ("Pay from $x", "Set amount")** also show a **+**, but it opens the product page, because the amount is the customer's to set. Sold-out products show no button.

**Product page (Food, Mart, other services).** Gallery, title, price (with the stock line at the right), cue chips (Pickup, Usually within…), a **store row** (logo, name, tick, rating and city; opens the store), **About**, then **More from <store>**. The one action lives in a sticky bar: **Add to cart · price**; once it is in the cart, a stepper beside **View cart**; **Order** for pay-any-amount items; **Sold out** disabled. The floating cart bar is not shown on this page, because the sticky bar and the header cart button already carry the cart.

**More from <store or expert>** is one pattern on product and service pages: the heading, then a sideways row of the same cards as the catalogue (product card or service card, same width, same + / stepper), running to the screen edge.

**One size, always in place.** The + is 28px, 8px in from the corner, on every card. While the product is in the cart it stays as **– 2 +** (28px high, about 70px wide); it does not fold away or open on tap, and the + keeps the same spot so a second tap adds one more. Products with options show the count and open the product page.

**Category icons** sit in a tinted circle with a white ring and a soft shadow, so they stand out from the cream page instead of blending into it.

**My communities.** Asked once on Food or Mart ("Which communities do you shop from?", Choose or Not now) and changed in Account. The choice only changes the order and never hides a store:

1. Stores that serve one of my communities.
2. Open now.
3. Rating, weighted by how many people rated.
4. Stores I ordered from or saved.
5. Name.

Products follow the same first step, then featured and newest. When my communities have stores in the line, **Stores** holds them and the stores that name no community, and **Discover other communities** follows with up to eight others (open and rated 4 or better first, in an order that changes daily, with the community named on the card). All Stores always lists everyone. The header pill is a look at one community for now: it does not change the saved choice and resets when the app closes.

**Privacy.** The choice stays on the device, is cleared on log out, and is never sent to Ciuna or shown to sellers. Saving it to the account needs legal advice first, because it can hint at ethnicity.
