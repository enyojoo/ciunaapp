"use client"

import type React from "react"
import { useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { LayoutDashboard, LogOut, Menu, X, Lock, Search, ChevronDown } from "lucide-react"
import { BrandLogo } from "@ciuna/shared"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { useAuth } from "@/lib/auth-context"
import { officeDataStore } from "@/lib/office-data-store"
import { cn } from "@/lib/utils"
import { usePermissions } from "@/lib/permissions"
import { useQueues, type QueueKey } from "@/lib/office-queues"
import { EmptyState } from "@/components/office/empty-state"
import { CommandPalette } from "@/components/office/command-palette"
import { PendingApprovalNotice } from "@/components/office/pending-approval-notice"
import { NAV_GROUPS, ROLE_LABELS, permissionForPath, type NavGroup, type NavItem } from "@/lib/office-nav"

interface OfficeDashboardLayoutProps {
  children: React.ReactNode
}

function pathMatches(pathname: string | null, href: string, exact?: boolean): boolean {
  if (!pathname) return false
  return exact ? pathname === href : pathname === href || pathname.startsWith(`${href}/`)
}

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar"

function RoleChip({ role }: { role: string | null }) {
  if (!role) return null
  return (
    <span
      className="inline-flex items-center whitespace-nowrap rounded-full bg-primary-tint px-3 py-1 text-xs font-semibold text-primary-text"
      data-testid="role-chip"
      title="Your role"
    >
      {ROLE_LABELS[role] ?? role}
    </span>
  )
}

function CountBadge({ queue }: { queue?: QueueKey }) {
  const { queues, ready } = useQueues()
  const q = queue ? queues[queue] : undefined
  if (!ready || !q || q.unavailable || q.count === 0) return null
  const late = (q.over_sla ?? 0) > 0
  return (
    <span
      data-testid={`count-${queue}`}
      aria-label={`${q.count} waiting${late ? `, ${q.over_sla} over target` : ""}`}
      className={cn("ml-auto inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-medium tabular-nums", late ? "bg-warning-surface text-warning-text" : "bg-neutral-surface text-neutral-text")}
    >
      {q.count > 99 ? "99+" : q.count}
    </span>
  )
}

/** Queue counts of every item in a group, added up: the number a person sees on the group tab. */
function useGroupCount(items: NavItem[]) {
  const { queues, ready } = useQueues()
  if (!ready) return { count: 0, late: false }
  let count = 0
  let late = false
  for (const i of items) {
    const q = i.queue ? queues[i.queue] : undefined
    if (!q || q.unavailable) continue
    count += q.count
    if ((q.over_sla ?? 0) > 0) late = true
  }
  return { count, late }
}

function GroupCount({ items }: { items: NavItem[] }) {
  const { count, late } = useGroupCount(items)
  if (count === 0) return null
  return (
    <span
      aria-label={`${count} waiting${late ? ", some over target" : ""}`}
      className={cn("inline-flex min-w-5 items-center justify-center rounded-full px-1.5 text-xs font-medium tabular-nums", late ? "bg-warning-surface text-warning-text" : "bg-neutral-surface text-neutral-text")}
    >
      {count > 99 ? "99+" : count}
    </span>
  )
}

/** The item of a group the current path belongs to: the longest matching href wins, so /fees/settings does not also light up /fees. */
function activeItem(items: NavItem[], pathname: string | null): NavItem | undefined {
  return items.filter((i) => pathMatches(pathname, i.href, i.exact)).sort((a, b) => b.href.length - a.href.length)[0]
}

const TOP_LINK = "relative flex h-10 shrink-0 items-center gap-2 rounded-full px-3.5 text-sm font-medium transition-colors " + "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1"

/** First row: the areas of Office as pills. The active area is filled; its count shows what is waiting inside it. */
function AreaNav({ groups, activeKey, dashboardActive }: { groups: { group: NavGroup; items: NavItem[] }[]; activeKey: string | null; dashboardActive: boolean }) {
  return (
    <nav aria-label="Office areas" className="hidden min-w-0 flex-1 items-center gap-1 lg:flex">
      <Link href="/dashboard" aria-current={dashboardActive ? "page" : undefined} className={cn(TOP_LINK, dashboardActive ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground")}>
        <LayoutDashboard className="h-4 w-4" aria-hidden />
        Dashboard
      </Link>
      {groups.map(({ group, items }) => {
        const on = activeKey === group.key
        return (
          <Link
            key={group.key}
            href={items[0].href}
            data-nav-group={group.key}
            aria-current={on ? "page" : undefined}
            className={cn(TOP_LINK, on ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground")}
          >
            <group.icon className="h-4 w-4" aria-hidden />
            {group.name}
            {on ? null : <GroupCount items={items} />}
          </Link>
        )
      })}
    </nav>
  )
}

/** Second row: the pages of the active area as tabs with an underline. Scrolls sideways when there are many; the active tab is kept in view. */
function SubNav({ group, items, pathname }: { group: NavGroup; items: NavItem[]; pathname: string | null }) {
  const active = activeItem(items, pathname)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('[aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" })
  }, [pathname])
  return (
    <nav aria-label={`${group.name} pages`} className="border-b bg-card">
      <div ref={ref} className="mx-auto flex w-full max-w-[1440px] gap-1 overflow-x-auto px-4 md:px-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {items.map((item) => {
          const on = active?.href === item.href
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={on ? "page" : undefined}
              className={cn(
                "relative flex h-11 shrink-0 items-center gap-2 border-b-2 px-3 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                on ? "border-primary font-medium text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              {item.name}
              <CountBadge queue={item.queue} />
            </Link>
          )
        })}
      </div>
    </nav>
  )
}

/** Phones and tablets: one full-height panel with every area as a heading and its pages under it. Replaces the area pills. */
function MenuPanel({ open, onClose, groups, pathname, who, role, onLogout }: { open: boolean; onClose: () => void; groups: { group: NavGroup; items: NavItem[] }[]; pathname: string | null; who: string | null; role: string | null; onLogout: () => void }) {
  return (
    <div id="office-menu" className={cn("fixed inset-0 z-50 lg:hidden", open ? "visible" : "invisible")} aria-hidden={!open}>
      <div className={cn("absolute inset-0 bg-foreground/40 transition-opacity", open ? "opacity-100" : "opacity-0")} onClick={onClose} aria-hidden />
      <div role="dialog" aria-modal="true" aria-label="Menu" className={cn("absolute inset-y-0 right-0 flex w-[min(22rem,100%)] flex-col bg-card shadow-xl transition-transform duration-200", open ? "translate-x-0" : "translate-x-full")}>
        <div className="flex h-14 shrink-0 items-center justify-between border-b px-4">
          <span className="text-sm font-semibold">Menu</span>
          <Button variant="ghost" size="icon" className="h-10 w-10" onClick={onClose} aria-label="Close menu"><X className="h-5 w-5" aria-hidden /></Button>
        </div>
        <nav aria-label="Office" className="flex-1 overflow-y-auto px-4 py-4">
          <Link href="/dashboard" onClick={onClose} aria-current={pathMatches(pathname, "/dashboard") ? "page" : undefined} className={cn("flex min-h-11 items-center gap-2 rounded-md px-3 text-sm font-medium", pathMatches(pathname, "/dashboard") ? "bg-primary-tint text-primary-text" : "text-foreground hover:bg-accent")}>
            <LayoutDashboard className="h-5 w-5" aria-hidden /> Dashboard
          </Link>
          {groups.map(({ group, items }) => {
            const act = activeItem(items, pathname)
            return (
              <section key={group.key} className="mt-5" aria-labelledby={`menu-${group.key}`}>
                <h2 id={`menu-${group.key}`} className="flex items-center gap-2 px-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <group.icon className="h-4 w-4" aria-hidden /> {group.name}
                </h2>
                <ul className="mt-1">
                  {items.map((item) => (
                    <li key={item.href}>
                      <Link href={item.href} onClick={onClose} aria-current={act?.href === item.href ? "page" : undefined} className={cn("flex min-h-11 items-center gap-2 rounded-md px-3 text-sm", act?.href === item.href ? "bg-primary-tint font-medium text-primary-text" : "text-foreground hover:bg-accent")}>
                        <span className="truncate">{item.name}</span>
                        <CountBadge queue={item.queue} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </nav>
        <div className="shrink-0 space-y-2 border-t p-4">
          {who ? <p className="truncate text-sm text-muted-foreground" title={who}>Signed in as {who}</p> : null}
          <div className="flex items-center justify-between gap-2">
            <RoleChip role={role} />
            <Button variant="outline" className="h-10" onClick={onLogout}><LogOut className="mr-2 h-4 w-4" aria-hidden />Log out</Button>
          </div>
        </div>
      </div>
    </div>
  )
}

/** Shown in place of a page the signed-in role has no permission for. */
function NoAccessPage({ role }: { role: string | null }) {
  return (
    <div role="status" className="mx-auto max-w-md space-y-2 py-16" data-testid="no-access">
      <EmptyState
        icon={Lock}
        title="You do not have access to this page"
        hint={`${role ? `The ${ROLE_LABELS[role] ?? role} role cannot use this area. ` : ""}Ask a super admin if you need it.`}
        action={
          <Button asChild variant="outline">
            <Link href="/dashboard">Back to dashboard</Link>
          </Button>
        }
      />
    </div>
  )
}

export function OfficeDashboardLayout({ children }: OfficeDashboardLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)
  const { signOut } = useAuth()
  const perms = usePermissions()
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen((o) => !o) }
      if (e.key === "Escape") setMenuOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  useEffect(() => setMenuOpen(false), [pathname])

  // while permissions load show every link (the API still enforces); once loaded, hide what the role cannot use
  const groups = useMemo(
    () => NAV_GROUPS.map((g) => ({ group: g, items: g.items.filter((i) => !perms.ready || perms.can(i.permission)) })).filter((g) => g.items.length > 0),
    [perms],
  )
  const dashboardActive = pathMatches(pathname, "/dashboard") || pathname === "/"
  const current = groups.find((g) => g.items.some((i) => pathMatches(pathname, i.href, i.exact))) ?? null

  const needed = permissionForPath(pathname)
  const blocked = perms.ready && needed !== null && !perms.can(needed)
  const handleLogout = async () => {
    try {
      officeDataStore.clearDataCache()
      officeDataStore.destroy()
      await signOut()
      router.push("/auth/login")
    } catch (error) {
      console.error("Logout error:", error)
      router.push("/auth/login")
    }
  }
  const who = perms.me ? perms.me.name || perms.me.email : null

  return (
    <div className="flex h-dvh flex-col bg-background">
      <a
        href="#office-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:shadow-md"
      >
        Skip to content
      </a>

      <header className="shrink-0 border-b bg-card">
        <div className="mx-auto flex h-14 w-full max-w-[1440px] items-center gap-3 px-4 md:px-8">
          <Link href="/dashboard" className="flex shrink-0 items-center gap-2 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1" aria-label="Ciuna Office, go to dashboard">
            <BrandLogo size="sm" />
            <span className="text-sm font-medium text-primary">Office</span>
          </Link>

          <AreaNav groups={groups} activeKey={current?.group.key ?? null} dashboardActive={dashboardActive} />

          <div className="ml-auto flex shrink-0 items-center gap-2 lg:ml-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden h-10 items-center gap-2 rounded-md border bg-background px-3 text-sm text-muted-foreground transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:flex"
              aria-label="Search merchants, orders and payouts (Cmd or Ctrl K)"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              <span className="hidden xl:inline">Search</span>
              <kbd className="rounded border bg-card px-1.5 text-xs">⌘K</kbd>
            </button>
            <Button variant="ghost" size="icon" className="h-10 w-10 md:hidden" aria-label="Search" onClick={() => setSearchOpen(true)}>
              <Search className="h-5 w-5" aria-hidden />
            </Button>

            <div className="hidden lg:block">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="h-10 gap-2 px-2" aria-label="Account menu">
                    <span className="flex size-8 items-center justify-center rounded-full bg-primary-tint text-xs font-semibold text-primary-text" aria-hidden>{(who || "?").trim().charAt(0).toUpperCase()}</span>
                    <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuLabel className="space-y-1">
                    <p className="truncate text-sm font-medium" title={who ?? undefined}>{who ?? "Signed in"}</p>
                    <RoleChip role={perms.role} />
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem onSelect={() => void handleLogout()} className="min-h-10 cursor-pointer">
                    <LogOut className="mr-2 h-4 w-4" aria-hidden />Log out
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <Button variant="ghost" size="icon" className="h-10 w-10 lg:hidden" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen} aria-controls="office-menu">
              <Menu className="h-5 w-5" aria-hidden />
            </Button>
          </div>
        </div>
        {current ? <SubNav group={current.group} items={current.items} pathname={pathname} /> : null}
      </header>

      <MenuPanel open={menuOpen} onClose={() => setMenuOpen(false)} groups={groups} pathname={pathname} who={who} role={perms.role} onLogout={() => void handleLogout()} />

      <main id="office-main" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto focus:outline-none">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-6 md:px-8">{blocked ? <NoAccessPage role={perms.role} /> : children}</div>
      </main>
        <PendingApprovalNotice />
      <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  )
}
