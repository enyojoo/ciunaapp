# MobileHome
The Home screen keeps its structure: header, hero slider, 2-column tiles from Office Hub Services. v2 changes polish only: logo, search, teal Refer pill and avatar in the header; the slider on the `hero` surface (headline and one line only: no label above, no button); tiles with service-line tints and no row gap; and a skeleton on a true first load. Region and language is not on Home: it lives in Account (`MobileAccount`). Active orders show as a count on the Activity tab, never as a card on Home.

**Upgrade:** tile row gap fixed (tiles flow with content), selected and accent colours follow v2, Russian copy written natively.

**As built.** Header (logo, search, Refer pill, avatar), the hero slider (headline and one line, no label, no button, no "Ad" pill), then the 2-column tiles with "Soon" tiles dashed after the live ones. On a first load with no cache the hero and the six tiles show as skeletons. No "orders need you" link: active orders show only as the count on Activity. **Not built:** the slider text comes from the app (three fixed slides), not from Office, so marketing cannot change it yet.
