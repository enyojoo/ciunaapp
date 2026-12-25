# MobileExperts
Directory with one Filters button, a sliding row of featured experts, then services as two-column cards (each service has its own Book button), a profile with a stat strip and a sticky Book bar, and a booking screen that pre-selects the first free day, dims busy days and shows both time zones.

**Upgrade:** fixes struck-through slots that look enabled, orange letter squares and language codes.

**As built.** Experts and services are two-column cards, the same shape as Mart products: a picture block (the service's photo, or its need's colour and glyph), price first, name, then who gives it. A service card ends in a soft orange Book button that goes straight to picking a time; tapping anywhere else opens the service. Services with an agreed price say Ask price and open a request. Buttons in a row line up. Expert cards have no button: they open the profile.

**Profile and booking, as built.** Profile: the storefront's header (a band in their field's colour under a clear bar with Share and favourite, the photo overlapping it, and on scroll a solid bar with the name beside Back), a stat strip that shows only the numbers that exist, one About card with the bio and labelled lines (Speaks, How you meet, Credentials; never bare language chips), and a sticky Book bar. **Filters.** The home, All experts and All services share one Filters button and sheet with Food and Mart: What do you need, How you meet, Language, Sort. The button shows how many are on, the sheet's button says how many results there are, and the choice carries over to All experts and All services.

**Booking card.** One card on every step (`BookingCard`): the service's picture, name and expert; while picking a time, the length, how you meet and the price; on Review, the day and time in the buyer's zone (plus the expert's when it differs), how you meet, and the total.

Booking: the booking card at the top, then Pick a time with a day strip that opens on the first free day, full days dimmed, one line naming both time zones, and a sticky Continue bar naming the chosen time. The step bar lists only the steps this booking has: Details appears when the buyer chooses online or in person, or their name or phone is missing. Back from Review returns to the times. The cancellation note in the card is not shown in the app until a cancellation policy exists.
