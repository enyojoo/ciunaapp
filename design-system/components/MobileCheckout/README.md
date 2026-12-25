# MobileCheckout
Cart as a sheet (`MobileCart`), then **Details**: Pickup or Delivery request (Pickup is free; a Delivery request has no price, the cost is arranged with the seller and paid to the carrier), the chosen way's fields (`MobileFulfilment`), contact, a summary, and a sticky **Continue** bar (it names the chosen pickup time). **Review** is the second step: the recap with Edit, then the online payment form (web) or one Pay button (store builds). The header reads Checkout on both steps, with a Details and Review progress bar. Success shows the check, a success haptic, the timeline and the next two actions. Marketplace checkout is a merchant flow, not Send's FX shell.

**Order on the page, as built.** How you get it first, then that way's fields, then contact name and phone, the order note, and the Summary. Digital and appointment items skip the first part. All marketplace checkout is online payment (YooKassa); there is no manual bank transfer or receipt upload.

**One-time online purchases skip Details.** A digital item, a plan or an appointment needs no pickup, no delivery and no extra answers, and the name and phone come from the profile, so checkout opens on **Review and pay** (summary, then the online payment). Details appear only for an order that needs Pickup or a Delivery request, extra answers for the seller, or when the profile has no name (or no phone the store requires). Items priced in another currency are paid in rubles at the active rate, and the Summary shows both.

**Expert checkout, by kind of service.** The time comes first (booking). Then:
- **Online service** (one way): opens on Review and pay. The review is the booking card (see MobileExperts): service, expert, day and time, "Online appointment: the meeting link arrives after payment", total.
- **In-person service** (one way): opens on Review and pay. The review shows "In-person appointment" with the place from the service's meeting instructions, or "the expert shares the place after payment".
- **Both online and in person:** Details shows "How you get it" with the two rows so the buyer picks one; then Review and pay.
- Name and phone come from the profile. If the profile has no name, or no phone (experts require one), Details asks for them first.

**Order of the Details step, and what it asks.** The order summary comes first (items, fees, total), then how you get it (Pickup point and time, or Delivery request address), then the order note. **Name and phone are not asked** for Food and Mart: they come from the profile. A field appears only when the profile lacks it: the name if it is empty, the phone only when the store requires one or a Delivery request needs it.
