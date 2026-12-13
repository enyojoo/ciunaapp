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

**Pay-any-amount products ("Pay from $x", "Set amount").** They cannot be added to the cart in one tap because the amount is the customer's. The round button on the picture is a **cart icon** instead of the plus: it opens the product page, where the amount is set. Sold-out products show no button.
