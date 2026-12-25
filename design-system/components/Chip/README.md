# Chip
Filters, categories, and the currency or region pickers. **Selected = ink fill with a white label**, never orange: orange is reserved for the one primary action.

- `Chip` for filters and categories, with an optional icon, a flag or a count.
- `RegionChip` shows the country and currency the app is serving ("Russia · RUB") and opens the region sheet.
- `CurrencyPill` is the flag, code and chevron beside an amount; pickers always name a currency by flag and code, because symbols collide ($ is USD, CAD, AUD).
- `Segmented` is for two to four mutually exclusive views (Delivery or Pickup).

**As built (region).** `RegionChip` is in the home header and renders only when more than one country is live, so it is not visible with Russia alone.
