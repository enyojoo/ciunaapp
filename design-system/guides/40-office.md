# Ciuna Office

Dense, calm, keyboard-first. The only surface that names providers. Card: `OfficeReview`.

## Problems this solves

- Queues are tables with no owner or SLA. The design shows **age, owner and SLA** on every queue and lets staff **claim** an item.
- Review is a long page. The design uses a **split layout**: queue and table on the left, documents and decision on the right, with templated rejection reasons the merchant sees word for word.
- Settings is one mega-page. The design splits by route: Regions, Hub services, Payment methods, Rates and fees, Roles.
- Navigation is flat. The design groups the sidebar and adds ⌘K.

## Shell

232px sidebar grouped as Work (Dashboard, Queues), Records (Merchants, Users, Transfers, Orders, Payouts, Compliance) and Settings. Top bar: title, ⌘K "Jump to anything", the **region switcher** (every list and number is scoped to the selected region or All regions) and the account. Content on `canvas`, panels on `plate` with hairline borders.

## Tables

Sticky header, saved views, column chooser, bulk actions, row click opens the record in a **sheet that slides in from the right** over the table (never a fixed section beside it), export. Side by side is kept only for review work where both halves are needed at once: KYC, listing review, the merchant queue, support threads and a transfer. Numbers right-aligned and tabular; status as `StatusBadge`; dates relative in lists, absolute in the panel. Empty and error states are designed.

## Queues

Merchant applications, listing review, exceptions, payouts, disputes, KYC. Each queue shows waiting count, median age and items over SLA. An item can be claimed; claimed items show the owner; unclaimed items sort first within SLA risk. The SLA target is a setting per queue.

## Review

Documents on the left of the panel with verification state, decision on the right. Decisions: Approve, Request changes, Reject. Request changes and Reject require a reason from a template (editable) that is shown to the merchant verbatim. Every decision writes to an append-only audit log: who, when, why.

## Roles

`ops`, `support`, `finance`, `compliance`, `super_admin`, plus region scope (a role can be limited to one region). A control the role may not use is hidden, never disabled without a reason.

## Hub services and regions

Hub services (`/settings/hub-services`) stay the CMS for the Home grid: on or off, order, title, description, icon image, route or link, and now **per region** (a tile can be live in Russia and Soon elsewhere). Regions (`/settings/regions`) holds the region pack: currency, languages, pay-in methods, document types, time zone, service lines, legal links.

## Providers

Provider names (payment, on-ramp, SMS, KYC vendors) appear only here, in Payment methods, Transfers and Compliance. They never leak into a template that a customer or seller can see.
