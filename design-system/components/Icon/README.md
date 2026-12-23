# Icon
One set, drawn on a 24px grid with a 1.75 stroke and round caps and joins. Use `Icon` with a `name`; colour comes from `currentColor`, so icons follow their text token. Sizes: 16 in chips and badges, 18 in small buttons, 20 in buttons and rows, 24 in tabs and tiles, 28 to 48 in empty states and heroes.

- The active tab uses stroke 2 inside a `primary-tint` pill; ratings use a filled star.
- Native may swap system affordances (back, share) for SF Symbols.
- Never use emoji. Icon-only buttons carry an `aria-label`.
- A new icon must match the grid, stroke and corner rounding, and be added here before it ships.
