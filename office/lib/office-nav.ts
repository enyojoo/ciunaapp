import {
  BarChart3, Building2, ClipboardCheck, ClipboardList, CreditCard, Gift, Images, MessageSquare, Package, ScrollText, Settings,
  ShoppingBag, Tags, TrendingUp, UserCircle, Users, Wallet, type LucideIcon,
} from "lucide-react"

type Queue = "merchants" | "payouts" | "listings" | "kyc" | "transactions" | "support"

/** One page. Pages of the same entry show as tabs at the top of each other. */
export interface NavPage { name: string; href: string; permission: string; /** queue whose open count shows as a badge */ queue?: Queue }
/** One line in the sidebar. `match` lists other addresses that belong to it, such as a record opened from a list. */
export interface NavItem { name: string; icon: LucideIcon; pages: NavPage[]; match?: string[] }
export interface NavGroup { key: string; name: string; items: NavItem[] }

/**
 * The sidebar: a few groups that open and close, each with a few entries; related pages are tabs of one entry.
 * Addresses never change when a page moves between entries. Permission keys are the server's (`api/lib/admin-roles.ts`,
 * served by `GET /api/admin/me`): a page a role cannot open is left out, and so is an entry or group left empty.
 */
export const NAV_GROUPS: NavGroup[] = [
  {
    key: "work", name: "Daily work",
    items: [
      { name: "Review queue", icon: ClipboardCheck, pages: [
        { name: "Listings", href: "/catalog-review", permission: "listings.review", queue: "listings" },
        { name: "Identity checks", href: "/kyc", permission: "users.read", queue: "kyc" },
        { name: "Approvals", href: "/approvals", permission: "merchants.read" },
        { name: "Account deletions", href: "/deletions", permission: "users.read" },
      ] },
      { name: "Support", icon: MessageSquare, pages: [
        { name: "Support requests", href: "/support", permission: "support.read" },
        { name: "Assistant", href: "/assistant", permission: "support.read", queue: "support" },
      ] },
    ],
  },
  {
    key: "people", name: "Accounts",
    items: [
      { name: "Users", icon: Users, pages: [{ name: "Users", href: "/users", permission: "users.read" }] },
      { name: "Merchants", icon: Building2, pages: [
        { name: "Merchants", href: "/merchants", permission: "merchants.read", queue: "merchants" },
        { name: "Reviews", href: "/reviews", permission: "merchants.read" },
        { name: "KYB requirements", href: "/kyb", permission: "kyb.manage" },
      ] },
      { name: "Experts", icon: UserCircle, pages: [
        { name: "Expert profiles", href: "/experts/profiles", permission: "experts.manage" },
        { name: "Expert services", href: "/experts/services", permission: "experts.manage" },
      ] },
      { name: "Compliance", icon: ClipboardList, pages: [{ name: "Compliance", href: "/compliance", permission: "users.read" }] },
    ],
  },
  {
    key: "money", name: "Orders and money",
    items: [
      { name: "Transactions", icon: CreditCard, pages: [{ name: "Transactions", href: "/transactions", permission: "support.read", queue: "transactions" }] },
      { name: "Orders", icon: Package, match: ["/orders"], pages: [
        { name: "Orders", href: "/marketplace", permission: "orders.manage" },
        { name: "Bookings", href: "/bookings", permission: "support.read" },
      ] },
      { name: "Payouts", icon: Wallet, match: ["/finance"], pages: [{ name: "Payouts", href: "/finance/payouts", permission: "finance.manage", queue: "payouts" }] },
      { name: "Rates and fees", icon: TrendingUp, pages: [
        { name: "Rates", href: "/rates", permission: "rates.manage" },
        { name: "Fees and commissions", href: "/fees", permission: "finance.manage" },
        { name: "Payout rules", href: "/fees/settings", permission: "finance.manage" },
        { name: "Send limits", href: "/limits", permission: "settings.manage" },
      ] },
    ],
  },
  {
    key: "content", name: "Catalog and content",
    items: [
      { name: "Catalog", icon: ShoppingBag, match: ["/food", "/mart", "/products"], pages: [
        { name: "Food products", href: "/food/products", permission: "catalog.manage" },
        { name: "Food vendors", href: "/food/vendors", permission: "catalog.manage" },
        { name: "Mart products", href: "/mart/products", permission: "catalog.manage" },
        { name: "Mart vendors", href: "/mart/vendors", permission: "catalog.manage" },
      ] },
      { name: "Categories and cities", icon: Tags, pages: [
        { name: "Categories", href: "/categories", permission: "catalog.manage" },
        { name: "Cities", href: "/cities", permission: "catalog.manage" },
      ] },
      { name: "Home and announcements", icon: Images, pages: [
        { name: "Home slides", href: "/home-slides", permission: "settings.manage" },
        { name: "Announcements", href: "/announcements", permission: "notifications.broadcast" },
      ] },
    ],
  },
  {
    key: "business", name: "Business",
    items: [
      { name: "Analytics", icon: BarChart3, pages: [{ name: "Analytics", href: "/analytics", permission: "finance.manage" }] },
      { name: "Referrals", icon: Gift, pages: [{ name: "Referrals", href: "/referrals", permission: "finance.manage" }] },
      { name: "Audit log", icon: ScrollText, pages: [{ name: "Audit log", href: "/audit", permission: "audit.read" }] },
      { name: "Settings", icon: Settings, pages: [{ name: "Settings", href: "/settings", permission: "settings.manage" }] },
    ],
  },
]

/** Every page except sign-in, which has no shell and needs no session. */
export const isOfficePath = (pathname: string | null) => !!pathname && pathname !== "/" && !pathname.startsWith("/auth")

const under = (path: string, base: string) => path === base || path.startsWith(`${base}/`)

/** The sidebar entry a path belongs to; the longest matching address wins, so /fees/settings is not taken for /fees. */
export function navEntryFor(pathname: string | null): { group: NavGroup; item: NavItem } | null {
  if (!pathname) return null
  let best: { group: NavGroup; item: NavItem; length: number } | null = null
  for (const group of NAV_GROUPS) for (const item of group.items) for (const base of [...item.pages.map((p) => p.href), ...(item.match ?? [])]) {
    if (under(pathname, base) && (!best || base.length > best.length)) best = { group, item, length: base.length }
  }
  return best
}

/** Permission a top-level route needs. Longest matching prefix wins; routes not listed need only an admin session. */
const ROUTE_PERMISSIONS: Array<[string, string]> = [
  ["/users", "users.read"], ["/deletions", "users.read"], ["/kyc", "users.read"], ["/compliance", "users.read"],
  ["/transactions", "support.read"], ["/assistant", "support.read"], ["/support", "support.read"], ["/orders", "support.read"],
  ["/marketplace", "orders.manage"], ["/bookings", "support.read"], ["/reviews", "merchants.read"], ["/catalog-review", "listings.review"],
  ["/food", "catalog.manage"], ["/mart", "catalog.manage"], ["/products", "catalog.manage"], ["/categories", "catalog.manage"], ["/cities", "catalog.manage"], ["/announcements", "notifications.broadcast"],
  ["/merchants", "merchants.read"], ["/kyb", "kyb.manage"], ["/experts", "experts.manage"], ["/audit", "audit.read"],
  ["/finance", "finance.manage"], ["/fees", "finance.manage"], ["/referrals", "finance.manage"], ["/analytics", "finance.manage"],
  ["/rates", "rates.manage"], ["/approvals", "merchants.read"], ["/settings", "settings.manage"], ["/home-slides", "settings.manage"], ["/limits", "settings.manage"],
]

export function permissionForPath(pathname: string | null): string | null {
  if (!pathname) return null
  let best: [string, string] | null = null
  for (const r of ROUTE_PERMISSIONS) {
    if ((pathname === r[0] || pathname.startsWith(r[0] + "/")) && (!best || r[0].length > best[0].length)) best = r
  }
  return best ? best[1] : null
}

export const ROLE_LABELS: Record<string, string> = { admin: "Admin", ops: "Operations", support: "Support", finance: "Finance", compliance: "Compliance", super_admin: "Super admin" }
