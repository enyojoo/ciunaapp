# Decisions

Every open question from the review, answered so the build can start. These are design-lead calls, recorded with the reason; each can be overruled by the owner, and the ones that need backend or business input say so.

| # | Question | Decision | Why |
| --- | --- | --- | --- |
| 1 | Font | **Onest** on every surface, system font as fallback. Load with `expo-font` on native and Expo web, Google Fonts or self-hosted on Seller and Office | Cyrillic and Latin drawn together, so Russian is not a fallback; free licence |
| 2 | Money format | **Locale-aware**: `12 500 ₽` in `ru`, `kk`, `uz`, `fr`; `₽12,500` in `en` | A Russian reader expects the number first; one component keeps it consistent |
| 3 | Tabs | **Home, Activity, Inbox, Account.** Inbox is new (chats and notifications) | One name per thing; chats and alerts had no home |
| 4 | Service-line tints | **Yes**, on tiles, tags and map pins only, never on buttons or text on white | Wayfinding without a second action colour |
| 5 | Cart | **Sheet over the store** (`MobileCart`). If a cart exceeds about eight lines or opens from a deep link, the same content opens full screen. Phase 2 may keep today's screen with the new content if the sheet slips | Fast, keeps context; checkout is the real page change |
| 6 | Cancel and Report a problem | **Build both.** Report a problem opens a support request with the order attached (no backend change). Cancel is allowed until the seller accepts and needs a small API addition and automatic refund | Support load and trust; the proposal is in `MobileOrderHelp` |
| 7 | Next country | **Kazakhstan, Send first**, then Food and Mart; Uzbekistan after. *Needs business input* | Shares Russian, adjacent corridors, large foreign community; Send needs only rails and language |
| 8 | City without delivery zones | **Stores and experts have service cities** (`SellerSetup`); the city pill filters on them | Own delivery is postponed, so zones cannot scope browsing |
| 9 | "All of Russia" listings | **No** for now: a store lists its cities | Keeps the filter honest; revisit with courier-network shipping |
| 10 | Experts in a metro area | **A service city is enough**; an expert may list several cities | Matches how people search |
| 11 | City memory | **Per device now**, per account in Phase 3 once Inbox and sync exist | Avoids an API dependency at launch |
| 12 | First-launch city suggestion | **Yes**, from the region pack and device locale, never GPS | Fast start without a location prompt |
| 13 | Own delivery by area | **Later.** Designed rows are removed; the code stays | Not planned this phase |
| 14 | Product options and variants | **Not in scope**; not in the code today | Do not design what is not built |
| 15 | Office artwork for tiles | **Required at launch** for the four live lines (`BrandAssets` spec); fallbacks are the exception | Real artwork lifts Home more than any other asset |

## Still needs a human
- Decision 7 (country) and any legal wording on receipts and documents per region.
- Real icon, splash and illustration files exported from `BrandAssets`.
- A native Russian reviewer for every string before launch.
