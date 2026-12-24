# SellerCatalog
Tools for Food and Mart vendors. The catalog list has status filters and a **stock toggle on every row**, so out of stock is one tap. The editor puts photos first, then language tabs (the default language is required), price, category, options, and a stock toggle; Save draft and Publish sit in a sticky bar with autosave. CSV import does a dry run: what will be created, what needs a fix, nothing live until published.

The editor opens in the sheet from the list.

**Autosave:** the editor saves a draft to the server as the seller types. A draft changes nothing customers see and sends nothing to review; Publish does. Unfinished products and unpublished changes are listed above the catalog with Continue and Discard draft, on any device. Closing the editor never asks to discard. If the server cannot be reached, the draft is kept on the device and the editor says so.

**Layout:** lists of records are a full-width table from 768px and list rows on phones. A row opens the record in a sheet from the right (`Drawer`), the whole screen on phones; the page stays dimmed behind it, and Back, close or Escape returns to the same place.

**Price:** a set price (with optional sale price), or the customer enters the amount between the seller's smallest and largest. Options are not offered for the second.

**Options:** groups such as Size or Extras. Each has a name, required, how many can be picked, and choices with a price difference (may be negative) and an availability switch.

**Review:** an approved listing whose title, description, photos, category or options change goes back to review and is hidden until approved; the editor says so before saving. Price and stock apply straight away. Rejected listings show the reason.
