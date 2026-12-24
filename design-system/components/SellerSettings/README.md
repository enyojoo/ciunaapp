# SellerSettings
The More menu, notification settings (new-order alerts repeat every two minutes until acknowledged) and payout methods (name must match the owner; changes need a code).

Payout methods are a table from 768px; a method opens in the sheet with Make default and Remove. Adding one is a sheet too.

**Layout:** lists of records are a full-width table from 768px and list rows on phones. A row opens the record in a sheet from the right (`Drawer`), the whole screen on phones; the page stays dimmed behind it, and Back, close or Escape returns to the same place.

**As built.** Settings is one page with tabs. A new order or booking repeats a sound every 2 minutes until handled (while a Seller tab is open). Live stores confirm payout method changes with a code emailed to the owner (needs `seller-screens.sql`). The legal name is shown as the account-holder hint; mismatches are left to Office verification, because Cyrillic and Latin spellings differ.
