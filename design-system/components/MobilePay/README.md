# MobilePay
The pay step for **Food, Mart and Experts. Every marketplace payment is online (YooKassa); there is no manual bank transfer or receipt upload here.** The provider is never named on screen.

How the provider works decides the screen:
- **Store builds (iOS, Android):** a hero with the total and the order, a summary, and one sticky **Pay** button. It opens the provider's native sheet, which shows the methods the shop accepts (card, SBP, SberPay, Apple Pay, Google Pay as enabled) and handles 3-D Secure and the hand-off to a bank app. We do not draw our own method list because the sheet owns it.
- **Web and Expo web:** the provider's form is embedded under the amount (a confirmation token creates it). It has its own method choice and fields; we set only its colours. The amount, the order, the deadline and the secure note stay ours.
- **Confirming:** after success the gateway still settles the payment. Skeleton, "Confirming your payment" and "Please do not pay again"; the screen polls and moves to the order page.
- **Deadline:** the order is held for the payment window and the screen says until when, in the shopper's time zone.

If online payment is off for the store, the screen says it is unavailable and offers nothing else. For Send, SBP is its own sheet (`MobileSend`).

**As built.** The pay area says "Pay by <time>. After that the order is released." from the order's own payment deadline, in the shopper's time zone. On store builds, a closed or failed payment sheet shows "Payment did not go through / You were not charged / Try again" above the pay section.
