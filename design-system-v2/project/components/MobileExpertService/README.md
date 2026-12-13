# MobileExpertService
The service page (`/experts/s/<id>`). It is also where a service is booked: **the times are on the page**, so there is no separate "choose a time" step before checkout.

Order: title and expert, price with the session length, short description, **How it works**, **Pick a time**, then "More from <expert>". A sticky bar names the chosen time ("Book · Tue 9, 10:00") and goes straight to checkout with that time held.

| Kind of service | How it works says | Times | Sticky bar |
| --- | --- | --- | --- |
| **Online, fixed price** | Online: the meeting link arrives after payment | Day strip and time grid | Book · time |
| **In person** | In person: "Meets in <city>" and the meeting instructions, or "The expert shares the place after payment" | Same | Book · time |
| **Both** | Online or in person: you choose at checkout | Same | Book · time |
| **Hourly** | As above, and the price line says it follows the length of the time chosen | Same; the bar hint shows that time's price | Book · time |
| **No open times** | As above | "No open times right now" with Notify me | Disabled |
| **Price on request** (quote) | As above, plus a Price row: the expert agrees the price; cannot be booked online yet | None | None |

Rules: times are shown in the buyer's zone and the expert's zone is named when it differs; the buyer is never asked for an address (the expert hosts); name and phone come from the profile, so checkout opens on Review and pay (see MobileCheckout). Booking a quote service needs a way to message the expert first, which does not exist yet.

**More from <expert>** is a sideways row of the same service cards the catalogue uses (the expert is already named in the heading, so the cards leave the expert out), the same pattern as "More from <store>" on a product page.
