# OfficeHubServices
The CMS for the Home tile grid, now per region. Each service line has a state per country (Live, Soon, Off), a title and description per language, an icon and a live tile preview. It controls the grid only; engines (checkout, send, booking) stay in the product. Region columns carry the flag and the country name.

**Layout:** the table takes the full width. A row opens the record in a sheet from the right (`Drawer`); the page stays dimmed behind it. Close or Escape returns to the same place in the table.

**As built.** Each service line is Live, Coming soon or Off, chosen in the table or the record. Coming soon shows a dashed card with a Soon badge on Home. Move and Home are listed after `home-soon-tiles.sql`.

Each line shows its own icon. The sheet edits wording per language, the state per country and the icon image, with Remove image to return to the drawn icon. The preview is the real Home tile.
