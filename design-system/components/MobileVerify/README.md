# MobileVerify
Verification is one guided path: choose document, capture with guidance (corners, glare, readable), review the photo, then a result. A failure is shown plainly with one action; the requirements come from the region pack's document list. The screen says what the document is used for and nothing it cannot promise.

**As built (decision: keep the current flow).** Verification is a hub with Identity and Address, each with a status badge (Not started, In review, Done, Rejected). Each is one form: country, document type, a photo upload, and Submit; a rejection shows the reason and the same form to resubmit. Limits (`MobileMoney`) link straight to the next one. **Not built and not planned for now:** camera guidance (corners, glare), the capture review with a live quality hint, and the three-step progress bar; they need image checks and a review queue. The partner (KYC bridge) page stays for sellers.

**Photo guidance, as built.** Before the photo, a short checklist (All four corners visible, No glare or shadows, Text is readable). The upload offers Take photo, Choose from library, or a file, and the chosen photo shows as a preview that can be changed before Submit. Still not built: a live quality hint and the three-step progress bar.

**Three steps, as built (replaces the single form above).** Identity and Address each go Document, Photo, Review, with a progress bar and Back. **Decided:** no live camera quality check; the photo tips and the review step do that job without judging pictures we cannot judge reliably.
