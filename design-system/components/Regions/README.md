# Regions
What a region pack defines (currency, languages, money format, phone and address, pay-in methods, documents, time zone, service lines, legal) with Russia live and next markets as columns. Components read the pack and never hardcode a country. See `guides/50-regions.md`.

**As built.** The Russia pack (currency, time zone, phone format, service lines) is in `packages/shared/src/region/region-pack.ts`, and phone fields format Russian numbers from it. The region chip appears once a second country is live.

**Decided.** The pack also carries languages, address fields, pay-in methods and documents for Russia. A second country is added as data here when it goes live.
