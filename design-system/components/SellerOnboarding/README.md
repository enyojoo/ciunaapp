# SellerOnboarding
**Partner flow:** the first screen is step 2 (what you offer); the checklist screens are step 4. Step 3 (the account form) is `SellerPartnerAccount`, step 5 is `SellerPartnerVerification`. See `guides/30-seller.md`.
Every partner joins through Ciuna Seller. The first screen asks **Where you are** (country with its flag and name, and language), as sign-in does in the customer app; the country sets the store's currency, payout methods, document requirements and time zone. They choose what they offer (Restaurant or café, Shop or supplier, Expert or service provider), and the type sets the checklist, the documents, and which tools they see afterwards. Each step shows Done, In review, To do or Fix; a rejected step shows the reviewer's words verbatim with one action. Submitting sends the application to the Office merchant queue (`OfficeReview`).

| Type | Checklist | Documents | Tools after approval |
| --- | --- | --- | --- |
| Food vendor | Business details, Documents, Menu (5 dishes), Delivery and hours, Payout, Submit | Registration, food-safety certificate, owner ID | Orders, Catalog (dishes), Earnings, Reviews |
| Mart vendor | Same, with Products and Stock instead of Menu | Registration, owner ID, product list | Orders, Catalog, CSV import, Earnings |
| Expert | Profile, Identity, Credentials, First service, Availability, Payout | Passport or ID, licence or certificates | Bookings, Services, Availability, Earnings |
