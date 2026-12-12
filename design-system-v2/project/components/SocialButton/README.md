# SocialButton
Sign in with Apple and Google, using each provider's own mark. Follow their button rules: Apple is black with the white Apple logo (or white with a black outline on dark grounds) and the label "Continue with Apple" or "Sign in with Apple"; Google is white with a grey outline, the four-colour G and "Continue with Google". Same 52px height and 16px radius as the primary button, never orange.

- On iOS, Apple sign-in is required whenever another social sign-in is offered. Place Apple first on iOS and web Safari, Google first on Android.
- Labels are translated; the mark never is. Use the providers' official artwork in production; the reference bundle draws the standard marks.
- Sit them under the phone field with an "or" divider (see `MobileAuth`). These are customer-app only; Seller and Office use email, password and a code.
