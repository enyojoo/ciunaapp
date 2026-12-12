# Platforms

One design language, four shells. The tokens and the reference bundle are shared; each shell decides density and navigation.

| Surface | Code | Shell | Density |
| --- | --- | --- | --- |
| Customer app | `mobile/` (Expo, native and web) | Tab bar under 768px, sidebar above | Comfortable: 16px gutters, 56px rows |
| Seller | `seller/` (Next.js, installable PWA) | Bottom nav under 768px, 248px sidebar above | Comfortable on phones, compact on desktop |
| Office | `office/` (Next.js) | Always sidebar, ⌘K | Dense: 13px table text, 40px controls |
| Documents | `api/` renderers | White A4 or email column | Print |

## Tokens in code

`tokens.json` is the source. `npm run design:sync` writes `packages/shared/src/design/tokens.generated.{ts,json}`, the generated blocks in each app's CSS, the Expo theme and the Tailwind config. v2 adds these token families to that pipeline: `line-*` (service-line tints), `hero*` (dark hero surface), `ink-2/ink-3/plate-quiet`, `shadow-*`, `size-*` and `dur-*`. Never hardcode a hex in a component.

## Native behaviour (Expo)

- Native stack header with a large title that collapses on scroll; system back chevron and swipe-back. Media screens (store, product, expert) use a transparent header over the image.
- Bottom sheets use the system form sheet with detents (`formSheet`), not custom modals.
- Press feedback on every tappable (`PressableScale`, 0.97) with light haptics; success haptic on pay, send and booking.
- Lists use `FlashList` with pull to refresh on root lists and swipe to delete in cart, favourites and recipients.
- Safe areas and the keyboard are handled on every screen with a sticky bar.
- The same components render on Expo web. At 768px and wider: sidebar instead of tabs, sheets become centred dialogs capped at 480px, content max width 1120px.

## Web specifics (Seller, Office)

Sidebar 248px (Office 232px), top bar 64px with search and notifications. Keyboard: ⌘K jump, `g` then a letter to go to a queue, `j`/`k` through rows, `Enter` opens, `Esc` closes a panel. Focus is always visible.

## Languages and scripts

Onest covers Latin and Cyrillic. Region packs add the font fallbacks for their scripts (Arabic, CJK, Devanagari) as system or Noto stacks. Right-to-left languages are not in scope for the first regions; layouts use logical properties (`margin-inline`, `padding-inline`) so adding them later is a token change, not a rewrite.

## Country selectors

Wherever a person chooses or sees a country (region sheet, recipient country, destination, Office region scope and tables), show the **flag with the country name** (`Flag` + text), never the name or a flag alone. Currencies in pickers use flag and code. Components: `PaymentMethodRow` and `ListRow` take a `flag`, `Field` takes a `flag` for the country input, group titles may carry a small flag.

## Social sign-in

Apple and Google use their own marks and button styles (`SocialButton`). Customer app only.
