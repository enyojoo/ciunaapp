# MobileAuth
Onboarding with no phone number. Four screens:

1. **Welcome:** region and language first ("Where you are"), detected from the device or browser and confirmable.
2. **Sign in:** Apple and Google, then email and password, Forgot password, and a link to create an account.
3. **Create an account:** Apple and Google shortcuts, then Full name, Email and a Password with a hint; the Terms line above the button; a link back to sign in under it.
4. **Email code:** after Sign in or Create account with email, a 6-digit code is emailed. It is checked on the sixth digit; resend after a timer. A good code lands on Home. Apple and Google skip this step.

Password reset is in `MobileSignup`. The wide layout is in `MobileAuthWide`. App lock (Face ID, fingerprint or PIN) is optional, off by default, and lives in Account → Security (`MobileSecurity`).

**As built (additions).** Sign in also shows an account-lockout banner and the invalid-credentials, suspended and code-not-sent errors under the field; the code screen has a Verify button for a missed auto-submit; the password reset shows its errors under the field. Russia is the only region today, so the region row opens a list of one.
