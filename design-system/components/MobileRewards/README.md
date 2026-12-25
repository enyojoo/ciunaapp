# MobileRewards
Favourites by type (stores, products, experts) with ink hearts, red when saved; Referrals with the code as the hero, one-line reward rule, progress and history; Profile with photo, name, email and phone (changes to contact details ask for a code).

**As built.** **Invite friends:** the code is the hero (eyebrow "Your code", Copy and Share buttons, the reward rule beneath); two tiles, Friends joined and Earned (lifetime); then the share link with QR and the tiered commission rules, the withdrawable balance with Withdraw, and a History group (avatar, name, completed transfers and "rewards until", earnings). **Profile:** always editable, no Edit mode; photo with Change photo, first name, last name, email (read-only, "contact support to change"), phone; a sticky Save changes bar that enables only when something changed; Delete account sits last. **Not built:** a code check when changing email or phone (email change goes through support), the "+7" phone prefix, and the Favourites 2-column grid (Favourites is still a list with swipe to remove).

**Favourites, as built.** The Stores, Products and Experts tabs each show the same two-column cards used in browsing, with the heart to remove (no swipe).

**Profile, leaving with edits.** Going back with unsaved changes asks "Discard changes?" (Keep editing or Discard).

**Profile, preview first.** The profile opens as a read-only preview: photo, name, an **Edit profile** button, and the four details (first name, last name, email, phone) as rows, with Delete account last. **Edit profile** switches to the form: Change photo, the fields (email stays read-only with its hint), and a sticky bar with **Cancel** and **Save changes** (Save is enabled only when something changed). Cancel asks "Discard changes?" if there are edits; Save returns to the preview with a "Profile saved" toast. Leaving mid-edit with changes also asks.

**Decided.** Changing the email is confirmed by a link to the new address. The phone number is contact information, not a sign-in, so it saves without a code until there is an SMS provider.
