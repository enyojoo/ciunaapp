# Amount
Money renders only through `Amount` / `formatMoney`. It follows the **region and language of the viewer**, not one global format.

| Locale | Format | Example |
| --- | --- | --- |
| `en` | symbol first, comma thousands, dot decimals | `₽12,500` · `$24.50` · `−₦450` |
| `ru`, `kk`, `uz` | number, narrow no-break space thousands, comma decimals, no-break space, symbol | `12 500 ₽` · `1 249,50 ₽` |

- A whole amount drops `.00` in lists and rows; breakdowns that add up always show cents. A currency with no minor unit (KZT, UZS) never shows decimals.
- Tabular figures everywhere; true minus (U+2212) before the symbol.
- Pickers name a currency by flag and code; rates use symbols on both sides.
- **Decision to confirm:** The first version forced `₽12,500` for every language. A Russian reader expects `12 500 ₽`, so the design system localises. Code, symbols and rounding rules stay shared.
