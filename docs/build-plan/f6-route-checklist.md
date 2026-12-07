# Customer route states (F6)

Every screen that fetches data must show a skeleton while loading, `LoadError` with retry when the request fails, and an empty state when the result is empty. A failed request must not look like an empty cart or an empty catalog.

Walk these on Expo web at 375px with the API slow, stopped, and empty.

| Route | Loading | Error + retry | Empty |
| --- | --- | --- | --- |
| Home `/` | Tile skeletons | LoadError | Unavailable |
| Food and Mart hub lines | Catalog skeleton | LoadError | No stores |
| Store and product | Header skeleton | LoadError, not "not found" | — |
| Cart | Skeleton | LoadError, not empty cart | Empty cart |
| Checkout | Quote skeleton | LoadError | — |
| Search | Result skeleton | LoadError | No matches |
| Activities | Row skeletons | LoadError | No activity |
| Send | Amount skeleton | FX retry | — |
| Order and chat | Skeleton | LoadError | — |
| Experts directory and profile | Skeleton | LoadError | No experts |
| Support, receipts, limits | Skeleton | LoadError | Empty list |
| Verification hub | Status card | Retry on eligibility | Not started |
| Transfer detail `/pay/[id]` | Skeleton | LoadError | — |
| Activities fulfillment | — | — | Delivery, pickup, or delivery-on-request chip |

Home shows an “orders need you” row when a seller message is unread. The exchange-rate chip and Send again are not on Home. Checkout and Send show a maintenance banner and refuse payment while Office maintenance mode is on. Food and Mart catalogs show 24 products, then Show more.
