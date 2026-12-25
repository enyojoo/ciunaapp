# MobileSend
Send is **two screens plus a pay sheet**, with no progress bar (the header title and the button label say where you are).

1. **Amount screen.** Numbers inside one white frame (You send, a swap button, They get) with currency pills (a pill shows its chevron only when the currency can be changed), the currency symbol small and the digits large beside it (22/700 symbol, 36/700 digits, baseline-aligned), then a rate line (no hold timer), the breakdown (fee and total only), and under the breakdown a **Recipient** section. The Recipient row is the control: empty it says "Choose recipient" and Continue is disabled with a note; tapping it opens the **recipient sheet** over the same screen (search, New recipient first, then your recipients for the receive currency; the chosen one has a check). After choosing, the row shows who and where (payout-country flag, "Ada Obi · GTBank ···4821") with Change, which reopens the sheet, and Continue is enabled.
2. **Review and pay.** The total on the hero surface and Pay with: the single method the backend offers (SBP with its mark in Russia, otherwise Bank transfer). This is the last step. **Pay** creates the SBP request and opens the **Pay by SBP sheet** over Review: the amount, a waiting line with the payment-window countdown, the way to pay, and *I'll pay later*. **Phones (the app, including on tablets, and mobile web)** show the SBP page in a frame inside the sheet: it carries this payment and lists the banks, and picking one opens that bank's app. The frame takes all the height left in a full-height sheet; above it is one line with the amount and countdown, below it the unpaid-request reminder as a quiet line (amber in the last five minutes) and *I'll pay later*. **Wide web (600px and up)** shows a centred dialog with a QR of the same link and *Copy payment link*, no frame. The sheet polls the transfer and the bank's webhook, closes itself when the payment is confirmed and opens the order; closing it early never cancels anything.

Same fee numbers as the website.

**Upgrade:** replaces the two bordered input boxes, the uppercase labels, the faded Continue button, and a separate recipient step.

**No arrival time and no rate-hold timer, on purpose.** The backend has no arrival estimate, and the quote is created fresh when you tap Pay (valid 60 seconds, used immediately), so a visible countdown or a "Today, by 18:00" would promise something the product does not guarantee. Add them back only when Office stores an arrival time per corridor and the quote is created before the review screen.

**SBP limits (new provider).** One QR up to ₽500,000; ₽500,000 a day; ₽900,000 in any rolling 7 days; 8 QR codes created and 5 paid per day; the bank blocks SBP after **4 unpaid QR codes in a row** (an anti-fraud rule: a QR cannot be cancelled and the block cannot be lifted by us).

**Not reaching the block (walk-around).** We cannot cancel a QR or undo a block, so Send avoids creating unpaid ones: (1) the same send to the same person while a request is still open reuses that QR instead of creating another; (2) a request left pending past its payment window counts as unpaid; (3) at 3 unpaid in a row, Pay asks for a confirmation before creating the fourth (screen 7); (4) at 4 Send stops and says SBP is paused and to contact support; (5) the sheet says plainly that unpaid requests pause SBP. We never route around a block that already happened.

**As built.** The 3-unpaid confirmation and the 4-unpaid stop ("new ones are paused, contact support") are enforced by the server and shown in the app as messages; returning from the bank app lands on the same Pay by SBP sheet, which keeps polling and opens the order when confirmed (no separate return screen).

**Messages have fixed places.** Nothing on the amount screen moves when a message comes or goes; each one uses a line that is always kept.
- **Limits:** one small line inside the amount card, under They get: "Min ₽500 · Max ₽20,000 per transfer". Over a limit the same line turns red with the short reason ("₽5,000 left today") and See limits.
- **Fee:** one small line at the foot of the Breakdown. "Couldn't confirm the fee." The fee row itself offers Try again, and the total says what is known ("₽1,000 + fee"). A bare dash is never shown; when there is nothing to retry the fee row says "Not available yet". Both small lines are 12px.
- **Rate:** the rate pill always shows. While loading it says Updating rate; without a rate it says so.
- **Long amounts:** the digits get smaller (36 down to 14) so the whole amount shows, and the row keeps its height.

**Office sets the limits.** The minimum and maximum come from Office (Limits), kept inside what the bank takes in one SBP payment (₽1,000 to ₽500,000). The line in the card, the amount Send opens with, the red message, Continue, the fee request and the server all use that one range. What the customer typed is never changed to fit it.
