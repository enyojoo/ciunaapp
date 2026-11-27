# DueTimer

## Purpose
Tells the seller how long they have to act on an order or booking before it breaches the SLA.

## Anatomy
Pill with a timer icon and a sentence: "Due in 12 min", "Due in 1 h 20 min", "Overdue by 6 min". 28px high on cards, 36px in the detail header.

## States
- Running: neutral, more than 5 minutes left.
- Warning: under 5 minutes, warning pair.
- Overdue: destructive pair and the word "Overdue".
- None: nothing rendered when there is no due time or the order is no longer live.
- Slot timer (pickup): neutral "Pickup in 1 h 20 min" above 15 minutes; warning inside 15 minutes "Pickup in 12 min"; warning "Slot started 5 min ago" and "Slot ended 45 min ago". Never destructive; after the grace period the order becomes the amber label Not collected.

## Rules
Always words plus colour. Minutes only, hours and minutes from 60 minutes. Refreshes every 30 seconds. Localised (en, ru, fr, es, zh, pt). Never uses orange.
Slot timers count to the slot start with a 15-minute warning threshold; SLA timers keep the 5-minute threshold. The two never show together on one card.

## Upgrade
Built today: running and overdue. New: the warning state under 5 minutes and the 36px size.
New vs built: the slot timer family (running, warning inside 15 minutes, started, ended) and its Russian copy. SLA states are unchanged.

## Code
`seller/components/orders/due-chip.tsx`
