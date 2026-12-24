# OfficePayouts
Merchant payouts as a run: period, gross, fees and net per merchant, and status (Pending, On hold, Paid). Finance reviews, approves selected payouts and exports; a held payout says why (for example the payout account name does not match) and needs a note to release. Totals are tabular; every release and hold is audited. While a seller has an open dispute and their available balance does not cover a payout, approving or paying it is refused (`DISPUTE_HOLD`) and the sheet says so; rejecting still works.

**Layout:** the table takes the full width. A row opens the record in a sheet from the right (`Drawer`); the page stays dimmed behind it. Close or Escape returns to the same place in the table.

**As built.** Hold and release with a required note; a held payout cannot be approved or paid. Needs `office-screens.sql`.
