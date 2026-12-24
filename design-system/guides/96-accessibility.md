# Accessibility

Targets: WCAG 2.2 AA on every screen, on iPhone, Android and the web. Token pairs are checked by the sync script; the rest is checked per screen. Cards: `MobileLargeText`.

## Per-screen checklist
- **Text** meets 4.5:1 (3:1 at 24px and up); controls, focus rings and icons 3:1.
- **Targets** are 48px, with 8px between them.
- **Status** is a word and an icon, never colour alone.
- **Large text:** at 200% (Dynamic Type, font scale) nothing clips or overlaps; layouts reflow; the primary action stays visible; amounts shrink one step before wrapping.
- **Reduced motion:** skeletons are static, sheets fade, no parallax or add-to-cart bump.
- **Haptics** never carry information alone.
- **Screen reader:** every control has a label; icon buttons name the action; images have alt text or are marked decorative; order follows the visual order; a sheet traps focus and returns it on close; errors are announced.
- **Keyboard (web):** every action is reachable, focus is always visible (2px, `focus`), Esc closes a sheet or dialog.

## Reading order examples
- **Send amount:** screen title, You send amount, currency, swap, They get amount, currency, rate line, breakdown rows, Recipient row, Continue.
- **Checkout details:** title, How you get it (radio group, each option with its cost), fields in order, Continue.
- **Order detail:** status, the one action, parties, progress, summary, reference.

## How to test
1. VoiceOver (iOS) and TalkBack (Android) through Send, checkout, Activity and Seller orders. 2. Set text to the largest size and repeat. 3. Turn on Reduce Motion. 4. Tab through Seller and Office with a keyboard. 5. Record the failures per screen in the PR.

## Text is shown in full

Names, titles, descriptions, labels and messages wrap onto more lines; they are never cut with "…" or clamped to a number of lines. Amounts stay on one line. A long text behind a "Read more" control is allowed.
