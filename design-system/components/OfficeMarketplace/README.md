# OfficeMarketplace

## Purpose

Control what customers see on the home screen: which service tiles, in what order, with what words in each language.

## Anatomy

- Tile list: drag handle, position, icon, name, subtitle, On and Off switch (Food, Mart, Send, Experts, Learn).
- Customer preview of the home screen.
- Copy editor: title and subtitle per language with limits and completeness note.
- Publish changes with unpublished count.
- Merchant detail, tab Pickup and delivery: a Delivery requests switch for the store, a Pickup points table (point, address, hours, slots, set by, status, Edit) and a read-only line for zone delivery.
- Edit side panel, same override pattern as zones: Office override chip, banner, name, note, address, weekly hours in MSK, slot length, prep time, days ahead, per slot, Active, live preview line, required reason, Revert to the seller's version, Save override.

## States

- On, Hidden (dimmed, neutral badge).
- Unpublished changes banner.
- Missing languages fall back to English and are listed.
- Turning off a line with dependants is blocked and says what to remove.
- Merchant: delivery requests on, delivery requests off (with who, when and why), point Live, point Paused (dimmed), point with no hours (customers see "Ask the seller"), Office edit marker.
- Switch-off dialog names open delivery requests that continue and asks for a reason.
- Pickup points: empty, loading, save error with a field message.

## Rules

- Customers see the published version only.
- Turning a line off hides it; existing orders continue.
- At least one tile must stay on.
- Only ops and super_admin edit; changes are in the audit log.
- An Office edit of a pickup point is marked Office edit, needs a reason, shows the seller who changed it, and can be reverted to the seller's version.
- Turning delivery requests off hides the option at checkout for that store only; open orders keep going and pickup and zone delivery are unaffected.
- Zone delivery stays as it is and is edited only in the zone tools.

## Upgrade

Built: a marketplace page that lists catalog items. New: home tile configuration, ordering, per-language copy and publish.

New from the pickup and delivery request plan (4.3): the merchant detail tab Pickup and delivery with the points table, the Office override panel and the per-merchant delivery requests switch. The override pattern for zones has no Office card yet, so this card defines it; zones should follow it. Not built.

## Code

office/app/marketplace, office/components/hub, office/app/merchants (pickup and delivery tab)
