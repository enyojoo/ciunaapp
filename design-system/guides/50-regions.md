# Regions

Ciuna starts in Russia and is built to open the next country without a redesign. A **region pack** is the data that makes a country. Components read it; they never hardcode it. Card: `Regions`.

## What a pack defines

| Field | Russia (live) | Notes |
| --- | --- | --- |
| `code`, `name` | RU, Russia | Shown in the region chip and sheet |
| `cities` | Moscow, Saint Petersburg, Kazan and others, each with a name per language and aliases | What the location sheet lists; the shopper picks a city, never types an address (`guides/80-locations.md`) |
| `currency` | RUB, ₽, 2 decimals | Also the pay currency for Food, Mart and Experts |
| `locales` | `ru` (default), `en`; later more | Interface languages and support languages |
| `money` | `ru`: `12 500 ₽`; `en`: `₽12,500` | See `Amount` |
| `phone` | +7, 10 digits, mask `900 123-45-67` | `Field` prefix and mask |
| `address` | street, building, flat, city, postcode | Order of fields and required ones |
| `payIn` | SBP, Mir and Visa cards, bank transfer | Names are generic; providers stay in Office |
| `payOut` | for Send: destination countries and rails | Separate from pay-in |
| `documents` | passport, residence permit, migration card | Verification flow reads this list |
| `timezone` | Europe/Moscow (UTC+3, MSK) | Cut-offs, bookings, SLA |
| `lines` | Food, Mart, Send, Experts on; Move, Home soon | Drives the Home grid with Hub services |
| `legal` | terms, privacy, consent text, support contact | Links in Account and at sign-up |
| `holidays`, `weekends` | calendar for delivery and cut-offs | Optional |

## How the app chooses a region

1. Detect from the device and the phone number prefix at onboarding; show "Where you are" with a confirm.
2. Keep it in Account → Region and language (one sheet). Changing region changes the currency, the lines and the pay-in methods, and warns about an open cart.
3. A person can **send to** other countries (Send is corridor-based) regardless of where they live; that is a Send setting, not a region switch.

## Launching a new region (checklist)

Currency and money format reviewed; strings in the region's languages plus `en`; phone, address and document rules; pay-in methods live and named generically; support contact and legal text; Office hub services set per line; seller onboarding documents; first stores and experts seeded; a launch test with real devices in the region's time zone.

## Rules

- Never branch on `if (country === 'RU')` in a component. Read the pack.
- A line shown as **Soon** is a promise: date and waitlist or hide it.
- Translations are by whole string. Never build a sentence from parts.
- The first launch language for a region is written natively, not machine-translated.
