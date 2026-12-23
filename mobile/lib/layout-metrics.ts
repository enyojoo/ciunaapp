export const CONTENT_MAX_WIDTH = 428
/** Icon + label stack (excludes tab bar top/bottom padding). */
export const TAB_BAR_CONTENT_HEIGHT = 52
export const TAB_BAR_ICON_SIZE = 22
export const TAB_BAR_LABEL_SIZE = 12
export const TAB_BAR_LABEL_LINE_HEIGHT = 16
export const WEB_PHONE_FRAME_PADDING = 12
export const REGULAR_WIDTH_BREAKPOINT = 600
export const TABLET_MAX_WIDTH = 480
export const DESKTOP_MIN_WIDTH = 1024
export const SIDEBAR_WIDTH = 256
export const TABLET_SIDEBAR_WIDTH = 88
export const HEADER_HEIGHT = 64
export const CONTENT_MAX_WIDTH_DESKTOP = 1440

export type LayoutMode = "mobile" | "tablet" | "desktop"

export function getLayoutMode(width: number): LayoutMode {
  if (width >= DESKTOP_MIN_WIDTH) return "desktop"
  if (width >= REGULAR_WIDTH_BREAKPOINT) return "tablet"
  return "mobile"
}

/**
 * Forms and detail pages (cart, checkout, orders, product, expert, favourites) stay this wide and centre on wide
 * web screens, instead of stretching across the whole window. On phones the screen is narrower, so nothing changes.
 */
export const NARROW_COLUMN = { maxWidth: 720, width: "100%", alignSelf: "center" } as const

/** From this width (web or a native tablet) Home has three tile columns and Activity shows list and detail side by side. */
export const WIDE_MIN_WIDTH = 768
/** Store and catalog pages, and Home, stop growing here and centre. */
export const STORE_MAX_WIDTH = 1120
/** The persistent cart beside the store pages on desktop web. */
export const CART_PANEL_WIDTH = 320
export const CART_PANEL_WIDTH_NARROW = 280

export const GRID_GAP = 12

/** Card columns for a grid this wide. */
export function gridColumnsForWidth(width: number): 2 | 3 | 4 {
  if (width >= 720) return 4
  if (width >= 500) return 3
  return 2
}

/** `NARROW_COLUMN` for store pages: capped and centred. Phones are narrower, so nothing changes there. */
export const STORE_COLUMN = { maxWidth: STORE_MAX_WIDTH, width: "100%", alignSelf: "center" } as const
