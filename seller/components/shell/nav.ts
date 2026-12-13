import { Home, ClipboardList, Package, Wallet, CalendarCheck, Briefcase, Clock, MessageSquare, Menu, Star, Users, Settings, type LucideIcon } from "@ciuna/ui-web"

export interface NavItem { href: string; labelKey: string; icon: LucideIcon; permission?: string; primary?: boolean; ready: boolean; /** Count badge key: orders or bookings waiting. */ badge?: "new" }

/** `ready` flips to true when a section's pages ship; keeps the shell honest about what exists. */
export function navFor(type: "store" | "expert"): NavItem[] {
  const common: NavItem[] = [{ href: "/", labelKey: "nav.home", icon: Home, primary: true, ready: true }]
  const store: NavItem[] = [
    { href: "/orders", labelKey: "nav.orders", icon: ClipboardList, permission: "orders", primary: true, ready: true, badge: "new" },
    { href: "/catalog", labelKey: "nav.catalog", icon: Package, permission: "catalog", primary: true, ready: true },
    { href: "/earnings", labelKey: "nav.earnings", icon: Wallet, permission: "earnings", primary: true, ready: true },
    { href: "/messages", labelKey: "nav.messages", icon: MessageSquare, permission: "messages", primary: false, ready: true },
    { href: "/reviews", labelKey: "reviews.nav", icon: Star, permission: "orders", primary: false, ready: true },
  ]
  const expert: NavItem[] = [
    { href: "/bookings", labelKey: "nav.bookings", icon: CalendarCheck, permission: "orders", primary: true, ready: true, badge: "new" },
    { href: "/services", labelKey: "nav.services", icon: Briefcase, permission: "catalog", primary: true, ready: true },
    { href: "/earnings", labelKey: "nav.earnings", icon: Wallet, permission: "earnings", primary: true, ready: true },
    { href: "/messages", labelKey: "nav.messages", icon: MessageSquare, permission: "messages", primary: false, ready: true },
    { href: "/availability", labelKey: "nav.availability", icon: Clock, permission: "availability", primary: false, ready: true },
    { href: "/reviews", labelKey: "reviews.nav", icon: Star, permission: "orders", primary: false, ready: true },
  ]
  // Team and Settings sit in the sidebar from 768px; on phones they stay in More.
  const account: NavItem[] = [
    { href: "/settings/team", labelKey: "more.team", icon: Users, permission: "team", primary: false, ready: true },
    { href: "/settings/notifications", labelKey: "more.alerts", icon: Settings, primary: false, ready: true },
  ]
  return [...common, ...(type === "store" ? store : expert), ...account]
}

export const MORE_ITEM = { href: "/more", labelKey: "nav.more", icon: Menu }
