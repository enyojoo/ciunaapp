# MobileAuthWide
Auth screens from 768px up (Expo web, tablet, laptop, desktop). One rule for every signed-out screen: **a single centred card, 440px wide**, on the canvas, with the logo above it. Card: canvas fill, 1px hairline, 28px radius, 32px side padding, raised shadow. Nothing stretches with the window.

- Under 768px: the phone layout (`MobileAuth`, `MobileSignup`): 16px gutters and the main action in a bar pinned to the bottom.
- 768px and up: the bar is removed and the action sits inline under the form. Welcome, sign in, create account and the three reset screens all use the same card.
- Vertical position: centred in the window, scrolling when the window is shorter than the card.
