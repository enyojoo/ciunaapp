# MobileAuth
Sign in and account creation **as the app is built**, restyled for v2. One card, five screens:

1. **Sign in:** a language chip at the top left (a globe and the language code, for example EN, never a flag, because a flag is a country) that opens the language sheet, and Help at the top right. "Welcome back", then **Sign in with Apple** and **Sign in with Google** (`SocialButton`), an "Or" divider, Email, Password with a show or hide control, Forgot password?, Sign in, and "Don't have an account? Sign up".
2. **Create an account:** the same chrome; the Terms line at the top; Apple and Google; Full name, Email, Password with a live rule ("At least 8 characters"); Create account; "Already have an account? Sign in".
3. **Forgot password, step 1:** email, then a 6-digit code is sent.
4. **Step 2:** the code in six boxes with autofill and a resend timer, checked on the sixth digit.
5. **Step 3:** a new password with the same rule, then back to sign in with a toast.

Errors say what to fix and never reveal whether an email has an account. Region is detected from the device and confirmed in Account (`MobileAccount`), not on auth screens. Phone sign-in is not in the app today and is not designed here.

**Upgrade:** replaces the earlier phone-first sketch, which did not match the product. The language chip loses its flag.