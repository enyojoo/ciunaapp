# SellerAuth
**Partner flow:** step 1 of 7 is registering here; step 2 is `SellerOnboarding`. See `guides/30-seller.md`.
Sign in with email and password, a two-step code (SMS or authenticator; owners can require it for staff), and partner registration, which is the single route into onboarding (`SellerOnboarding`). Seller is a website: sign-in lives at `seller.ciuna.com`, with password managers and passkeys supported.

**As built (decided).** Two-step sign-in uses an authenticator app only (no SMS provider). The owner can require it for everyone, and the API refuses password-only requests.
