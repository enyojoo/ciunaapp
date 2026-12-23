# OfficeAnnouncements
Service notices to customers' phones (needs `notifications.broadcast`). The sheet composes title and message (English required, other languages optional) and an optional language audience. Sending shows the recipient count and asks to confirm; the request carries an idempotency key so a retry cannot send twice. At most 3 in any 24 hours across all staff. Announcements are opt-out and are for service notices only, never marketing. A queued or sending one can be cancelled; delivered notifications stay. Until the database update has run, the page says it is not switched on.

**Layout:** the table takes the full width. A row opens the record in a sheet from the right (`Drawer`); the page stays dimmed behind it. Close or Escape returns to the same place in the table.
