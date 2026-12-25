# Locations, addresses and fulfilment

This is how place works in Ciuna, taken from the codebase (`mobile/lib/location.ts`, `packages/shared/src/geo`, `marketplace/fulfilment.ts`, `mobile/components/*picker*`, `seller/components/fulfillment`). The designs follow it.

## Principles

1. **The shopper chooses a city, not an address; the seller chooses the cities they serve.** The city is picked from a list (the region pack's cities, in English and Russian) and is device-local. It scopes browsing for Food, Mart and Experts together. No GPS, no saved address book, no map.
2. **An address is asked once, per order, only when the way of getting it needs one.** A delivery request needs street and apartment; pickup needs a point and a time; digital and online items need nothing.
3. **Stores say how they get orders to you; shoppers do not have to guess.** Every store card carries one line: Pickup, Delivery on request, or Pickup · Delivery on request.
4. **Time is always in the right zone.** Pickup times use the point's zone and say so when it differs from the phone; cut-offs and bookings show the zone.
5. **Money for delivery is plain.** A delivery request shows no price: the seller arranges a carrier and the buyer pays the carrier directly; Ciuna charges the goods only. (Own delivery with a fee in the quote is planned for later.)

## Browsing: city and community

- **City:** the header pill on Food, Mart and Experts (`LocationPill`) opens the location sheet. Sections: All areas, Stores available (cities where at least one store serves), Popular, All cities. Search in English or Russian, tolerant of case, accents and spellings. The empty state offers another area or all communities.
- **Rule:** a city keeps stores that list it as a **service city**, plus digital sellers. For Experts, online services always show and in-person ones show when the expert lists the city. (Today the code matches on a store's own delivery zones; with Own delivery postponed, service cities replace that.)
- **Community:** Nigerian, African, Chinese, Indian, Arab, Latin American, Turkish, Vietnamese, Korean, Central Asian. A store lists the communities it serves; choosing one narrows stores and their products. Chosen from the community pill beside the city on Food and Mart, in the same kind of searchable sheet; stores are asked for theirs when they join. That pill is a look for now; the communities a shopper saves in **My communities** change the order of stores and hide nothing (see `MobileCatalog`).
- **Not on Home.** Home keeps the slider and tiles; the pill lives on the three service lines.

## Checkout: how you get it

See `MobileFulfilment`. **Two ways in this phase:** Pickup (point, day, slot, 4-digit code afterwards) and Delivery request (address, window, note, phone; cost agreed later, paid to the carrier). After paying, `MobileOrderDelivery` shows the pickup code card, the waiting state, or the arranged carrier with tracking.

**Later: Own delivery.** The code supports a store delivering itself by area (city, district, fee, estimate, minimum order). It is not planned for this phase and not designed. It would be a third row in "How you get it", with a delivery-area choice and an address field; the browse cards would then also show fee and time.

## Seller

Delivery and pickup in Seller (`SellerSetup`): **Service cities** first (picked from the region pack list; at least one to go live), then store hours, pickup points (each with a city, which also adds it to the service cities) and delivery requests (arranged only in the service cities). Experts list the cities they see clients in. On an order (`SellerFulfilment`): arrange delivery by recording a carrier, cost, expected time, tracking and note; hand over pickup with the code.

## Regions

The region pack supplies the **city list** (name in each language, aliases), used by shoppers to choose a city and by sellers to choose their service cities, the time zone of its pickup points and the address field order. Launching a country means adding its cities and language names; no screen changes. Russia lists about 50 cities where most foreigners live, study and work, with the first ten shown as Popular.

## Open questions

- **Decided:** stores and experts have **service cities** (see above). Still open: should a store be able to say "all cities in Russia" for products that ship anywhere, and is a service city enough for Experts who work in person in a metro area (Moscow region) rather than one city?
- Do other countries keep the city-only model, or do some need district or neighbourhood at browse level?
- Should the city be remembered per account (so it follows the person across devices) instead of per device?
- Do we want a "nearest city" suggestion on first launch (from the region pack, not GPS)?
