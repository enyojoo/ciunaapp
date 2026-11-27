# SellerCarrierGuide

## Purpose
A short, collapsed guide that teaches a seller how to send an order with a given carrier and what to enter in Arrange delivery.

## Anatomy
- Collapsed row: help icon, "How to send with Yandex Go", chevron. 48px high.
- Open: one line of lead, 4 or 5 numbered steps (one action each), a neutral note (who pays, what to tell the buyer).
- Guides for Yandex Go, Boxberry and Your own courier. Other has none, so the row is hidden.
- Also a sheet "How to send an order" opened from Delivery and pickup, listing the three guides, first one open.

## States
Collapsed (default); open; sheet list; English; Russian.

## Rules
- Collapsed by default; one guide open at a time in the sheet.
- Steps are plain and short; the buyer pays the carrier directly is always stated.
- Text is content, edited in Office per language (en, ru, fr, es, zh, pt) so it can change without a release. The Russian text shown is a draft for the owner to approve.
- No payment-provider names and no links to carrier accounts.

## Upgrade
New. Content stored in hub content (guide per carrier per language).

## Code
`seller/components/orders/carrier-guide.tsx`
