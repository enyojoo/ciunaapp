# Button
One orange primary per screen: the thing the person came to do (Pay, Send, Book, Accept). Everything else is ink, outline or quiet.

- **Variants:** `primary` (orange, white label), `ink` (dark, for the second most important action or on orange-heavy screens), `secondary` (outline), `quiet` (filled neutral), `ghost` (orange text), `danger-quiet` / `danger` (destructive).
- **Sizes:** `lg` 52px for the sticky bottom CTA; `md` 48px; `sm` 36px inside rows and tables.
- **Labels name the action** with the amount when money moves: "Pay ₽6,700", not "Continue".
- **Disabled** is `plate-quiet` fill with `ink-2` label, never a faded orange. A one-line reason sits above the bar.
- **Press:** scale .97 in 120ms and a light haptic on native. Loading keeps the full colour and shows a spinner in place of the icon.
- **Upgrade from today:** the current app fills filter chips, hearts, tiles and the cart icon with orange. They move to ink or outline.
