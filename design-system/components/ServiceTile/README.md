# ServiceTile
The Home grid stays **2 columns of icon tiles with a heading and one line of subtext**, driven by Office → Hub Services (`icon_url`, title, description, order, on/off). The design changes the polish, not the structure.

- Artwork sits in a 56px well tinted with the service line (`line-<name>`, one per line); line tints are wayfinding only, never button fills.
- Tile = `plate`, 20px radius, `shadow-raised`, 148px min height, so six or eight tiles fit without a gap bug.
- A line that is planned shows as a dashed `soon` tile only when Office marks it `coming_soon` for the region.
- No personal rails on Home (Now cards, Send again). Active orders surface as a count on the Activity tab.
- Every line has its own drawn icon (see BrandAssets). A line without one shows a neutral briefcase on `primary-tint`.
