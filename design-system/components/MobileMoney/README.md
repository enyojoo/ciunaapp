# MobileMoney
Recipients (grouped by country with flags, search, swipe to delete), the new-recipient form whose fields come from the destination country (bank or mobile money, masks), and Limits with a meter, per-transfer minimum and maximum, and the step that raises the limit.

**As built.** **Recipients:** Add is a small orange pill in the header; search first; groups by the country of the recipient's currency (flag and country name, A to Z); a row is avatar, name, bank and the last four digits, and the country flag; tapping opens the edit form; on phones swipe left to delete (it asks first), on web a small trash button ends the row. **Limits:** a Daily and a Monthly meter with what remains and when each resets; a **Per transfer** block with Minimum and Maximum when they are set; **Request a higher limit** opens a support request. When no limit is set it says so. **Not built:** the new-recipient form's Country field and Bank / Mobile money switch (the form still picks a currency), and per-country account-number hints.

**New recipient, as built.** The first field is **Country** (flag, country name and its currency, for example "United States · USD"); the fields below follow from it, and the country is locked when editing. Save is a sticky bar. **Not built:** the Bank / Mobile money switch (no mobile-money payout exists on the server yet).

**Account hints, as built.** The account, routing, sort code and IBAN fields say what to type.

**Bank or mobile money, as built.** When Office switches on mobile money payouts for a currency (Rates, edit the currency), the new-recipient form offers Bank account or Mobile money, then the network and the number with its country code. Off by default; the team sends these payouts by hand. Needs `mobile-money.sql`.
