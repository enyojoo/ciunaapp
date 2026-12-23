# MobilePayOnline
The states around the provider's payment form and sheet (see `MobilePay`). **First load:** a skeleton the size of the form, never a "Loading" message; the provider is not named. **Back from a bank app or 3-D Secure:** SBP, SberPay and 3-D Secure leave the app and return through a deep link or the return address; we land on "We are checking your payment", never on the form again, and the order moves on when the webhook confirms. **Did not go through:** cancelled, declined or token expired says plainly that nothing was charged, keeps the order and offers Try again (a fresh token); when the payment window has run out the order is released.

Card details go straight to the provider. For Send, SBP is its own sheet with a QR and a countdown (`MobileSend`).
