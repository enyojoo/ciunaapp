# StickyBar
Pins the screen's one primary action. A one-line note above explains a disabled button or adds reassurance. Up to two buttons side by side (secondary left). The floating variant is the cart bar over a list. It respects the safe area and the keyboard.

**One bar everywhere.** Screens use `StickyActionBar`, never a bar of their own. It keeps the phone's safe area under the button (34 on iPhones with a home indicator, at least 12 elsewhere), so the button never runs into the rounded corners. Every button in it is `lg` (52 high), and a quantity stepper beside one is the same height. An unread dot sits on the button's icon, never in its label. The same action does not appear twice on the page.
