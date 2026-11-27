# OfficeAnalytics

## Purpose

Read marketplace health at a glance: GMV, commission, seller activity and payouts over a period.

## Anatomy

- Period presets (7, 30, 90 days) and a currency switch.
- Eight tiles: GMV, commission with take rate, fulfilment rate, cancellation rate, active sellers, new sellers, median time to accept, median time to first order.
- Daily GMV bars with an accessible label and a table alternative.
- Orders by section, top sellers, applications, payouts requested.
- Logistics tab: tiles for delivery request share, median time from paid to delivery arranged, uncollected rate and checkout drop at the delivery step; a fulfilment mix bar (pickup, delivery request, zone delivery) with a table alternative; time to arranged by carrier; drop by option last chosen; a signals list; a note that these inform the go or no-go on courier integration.

## States

- Populated 30-day view.
- Zero state: dashes and a plain message, layout stays.
- Multi-currency: money tiles follow the selected currency, others do not.
- Logistics: populated, zero state (dashes, layout stays), loading skeleton, error with retry. Logistics has no money, so the currency switch is not shown.

## Rules

- Amounts per currency are never converted.
- Bars carry an accessible name and a table alternative.
- Zero is shown as a dash when there is nothing to compute.
- Every rate states its numerator and denominator. The mix covers paid Food and Mart orders; uncollected rate is against pickup orders; checkout drop is against checkouts that reached the delivery step.
- The go or no-go note says thresholds are not set; the numbers are inputs, not a verdict.
- The mix bar has an accessible label and a table alternative; segments are labelled directly, not by colour alone.

## Upgrade

Differs from built Office: Built chart has hover titles only. Upgrade adds the explicit table alternative and period text with time zone.

New from the pickup and delivery request plan (5): the Logistics tab. Counts need events (`delivery_arranged`, `not_collected`) and a checkout step event that do not exist yet; the delivery-related support request count needs a tag on support threads (to verify).

## Code

office/app/analytics/page.tsx, office/app/analytics/logistics (planned)
