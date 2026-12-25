# MobileAccount
Account (not "More"): identity with verification state, a nudge card, inset grouped lists, region and language in one row. Verification is one guided path. PIN is a full-screen keypad outside the tabs.

**Upgrade:** removes the Language dropdown inside a row and the duplicate Profile pill.

The **Region and language** row opens one sheet, shown as the last phone: the **region** as flag rows, then the **language** with a search field above a scrolling list of native names, the English name beneath each and a check on the current one.

- **Why a list, not chips or a dropdown:** the set grows past four (Kazakh and Uzbek come with the next regions), a native dropdown is hard to use on a phone, and every language is readable in its own name. On desktop web the same list opens as a popover or dialog.
- **Search:** shown above the list. It matches the native name, the English name and common spellings, and filters as you type; with seven languages or fewer the field may be hidden, but the sheet keeps the same shape so it never changes layout when a region adds languages.
- **No flags on languages.** A flag stands for a country, not a language: English, Spanish, French, Portuguese and Chinese are spoken in many countries and no single flag is right. Flags stay on the region rows, where they name a country. The native name is the identifier.
- It is the only place to change region and language after onboarding; Home does not carry it.

**As built.** One **Region and language** row (value "Russia · English") opens the sheet: a Region group with flag rows, then Language with a search field and each language in its own name with the English name beneath and a check on the current one.

**As built, matching the card.** Identity is a left-aligned row (56px avatar, name, email, a status badge: Verified, In review or Not verified; tapping the badge opens verification, tapping the row opens Profile). The nudge ("Verify to raise your limit / Takes about 3 minutes", Start button) hides once verified or in review. Groups: **Money** (Recipients, Limits with the monthly limit as its value), **App** (Region and language with the flag and "Russia · Русский", Notifications, Security with On or Off, Favourites), **Help** (Support, Invite friends with the reward when it is a fixed amount, Legal), then Log out (always asks first) and the version line.

**My communities** sits under Region and language in the App group, with the first choice and "+N" as its value. It opens a sheet of chips (any number, or none) and Save.
