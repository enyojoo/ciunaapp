# Supabase email templates

Paste each file into **Supabase Dashboard → Authentication → Email Templates**. The templates show the 6-digit `{{ .Token }}`, which the app asks for.

| Template in Supabase | File | Used for |
| --- | --- | --- |
| Confirm signup | `confirm-signup.html` | Code after Create account |
| Magic Link | `magic-link.html` | Code after email and password sign-in |
| Reset Password | `reset-password.html` | Code in Forgot password |
| Change Email Address | `change-email.html` | Code when someone changes their email |
| Reauthentication | `reauthentication.html` | Code before a sensitive change |
| Invite user | `invite.html` | Invitation link (button) |

Also in **Authentication → Providers → Email**: turn **Confirm email** on, so a new account has no session until the code is entered. The code length is 6 digits (Settings → Email OTP length). Apple and Google sign-in skip the code.
