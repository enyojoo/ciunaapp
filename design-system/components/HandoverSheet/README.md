# HandoverSheet

## Purpose
Completes a pickup order. The seller enters the buyer's 4-digit pickup code, or hands over without it and gives a reason.

## Anatomy
- Sheet on phones, centred dialog on desktop.
- Title "Enter the pickup code" and a line naming the buyer, four code boxes (64 by 68, tabular figures), Hand over order (primary), Hand over without code (quiet link-style button).
- Without code: title "Hand over without a code?", Reason options (Buyer lost the code, Buyer's phone is off, I know this buyer, Other), a note field for Other, Hand over without code, Back to code.

## States
Empty; partly typed (Hand over disabled); four digits (enabled); wrong code (boxes in the destructive pair and "Check the code with the buyer"); without code; reason missing ("Choose a reason."); note missing for Other; Russian; desktop dialog. Success closes the sheet with a toast "Order CIU-1008 handed over".

## Rules
- Numeric keypad opens at once; focus moves box by box; paste of four digits fills all.
- The code is never shown to the seller anywhere.
- A wrong code never blocks the handover; the reason path is always available.
- The reason is stored in the `handed_over` event and shown in Office.
- Confirmation is the action itself; no extra dialog.

## Upgrade
New. Needs the `ready`, `handover` order actions and `pickup_code` on the order.

## Code
`seller/components/orders/handover-sheet.tsx`
