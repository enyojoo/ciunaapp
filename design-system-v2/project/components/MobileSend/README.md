# MobileSend
Send is **two screens**, with no progress bar (the header title and the button label say where you are).

1. **Amount screen.** Numbers inside one white frame (You send, a swap button, They get) with currency pills (a pill shows its chevron only when the currency can be changed), the currency symbol small and the digits large beside it (22/700 symbol, 36/700 digits, baseline-aligned), then a rate line (no hold timer), the breakdown (fee and total only), and under the breakdown a **Recipient** section. The Recipient row is the control: empty it says "Choose recipient" and Continue is disabled with a note; tapping it opens the **recipient sheet** over the same screen (search, New recipient first, then your recipients for the receive currency; the chosen one has a check). After choosing, the row shows who and where (payout-country flag, "Ada Obi · GTBank ···4821") with Change, which reopens the sheet, and Continue is enabled.
2. **Review and pay.** The total on the hero surface and Pay with: the single method the backend offers (SBP with its mark in Russia, otherwise Bank transfer). This is the last step.

Same fee numbers as the website.

**Upgrade:** replaces the two bordered input boxes, the uppercase labels, the faded Continue button, and a separate recipient step.

**No arrival time and no rate-hold timer, on purpose.** The backend has no arrival estimate, and the quote is created fresh when you tap Pay (valid 60 seconds, used immediately), so a visible countdown or a "Today, by 18:00" would promise something the product does not guarantee. Add them back only when Office stores an arrival time per corridor and the quote is created before the review screen.
