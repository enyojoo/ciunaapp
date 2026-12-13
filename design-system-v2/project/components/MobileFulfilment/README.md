# MobileFulfilment
Checkout, "How you get it". **Two ways in this phase.** Pickup is free and shows its hours. A Delivery request has no price (the cost is arranged with the seller and paid to the carrier) and no fixed time (the shopper chooses a window).

| Way | What the shopper does | Rules |
| --- | --- | --- |
| **Pickup** | Choose a pickup point, a day and a time slot | Slots need the point's weekly hours; times are in the point's time zone and the screen says so if the phone differs; full slots are dimmed; the button names the time ("Continue · Pickup today 13:00"); a code is issued after payment |
| **Delivery request** ("arranged") | Type an address, choose a window (any time, morning, afternoon, evening, each with its hours), add a note and a phone | No price: the seller arranges a carrier afterwards and the buyer pays the carrier directly; Ciuna charges the goods only. A note at the top names the cities the store arranges delivery in (its service cities) |

**Own delivery by area** exists in the code but is **not planned for this phase**, so it is not designed here. When it comes it becomes a third row in the same list. A store that offers only one way shows only that row.

Contact name and phone are asked once; a phone is required for delivery requests. Digital and appointment items skip these.

**Where, as built.** A store's **service cities** (`hub_vendors.delivery_request_cities`) show as a note above the Delivery request address: "This store arranges delivery in Moscow, Saint Petersburg." An expert's **city** (`expert_profiles.city`) shows on an in-person appointment: "Meets in Moscow", with the service's meeting instructions. Nothing shows while they are empty. In-person buyers are never asked for an address: the expert hosts. When a service offers both ways, "How you get it" shows two rows with icons (video for online, pin for in person).
