# SellerPartnerAccount

**Languages:** the languages a seller serves customers in are chosen when joining and can be changed on the profile; at least one stays. They show as "Speaks" on the store or expert page.
**Partner flow:** step 3 of 7. Step 1 (`SellerAuth`) is sign-in details only; step 2 (`SellerOnboarding`) chooses what the partner offers; this form follows, one per partner type, matching the code (`onboarding`). See `guides/30-seller.md`.

| Field | Food or Mart vendor | Expert |
| --- | --- | --- |
| What you offer | Chosen in the previous step (`SellerOnboarding`), shown here as a locked row; the header back button returns to change it | same |
| Name | **Store name**, shown to customers | **Name clients see**, a professional name |
| Registered in | country of the business | country of the person |
| Operating in | country where it sells | country where they work |
| Languages you work in | languages for customers and the team (at least one) | languages they work in with clients (at least one) |

Registered country cannot change later. **Operating in** is prefilled from Where you operate in the last step. A person invited to an existing store skips this form and accepts the invite. Categories (Mart), cuisine (Food), credentials and services (Expert) come later, in setup and the catalog.

**Communities you serve** (stores only): up to five, optional, asked here because shoppers who choose a community only see stores that serve it. A store that skips it sees it as an optional item in its setup checklist, and can change it in the business profile.
