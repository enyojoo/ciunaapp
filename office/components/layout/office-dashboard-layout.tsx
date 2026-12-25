"use client"

import type React from "react"
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { ChevronDown, Globe, LayoutDashboard, LogOut, Menu, X, Lock, Search, ShieldCheck } from "lucide-react"
import { OFFICE_LOCALES, t, useOfficeLocale, type OfficeLocale } from "@/lib/i18n"
import { BrandLogo } from "@ciuna/shared"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth-context"
import { officeDataStore } from "@/lib/office-data-store"
import { cn } from "@/lib/utils"
import { usePermissions } from "@/lib/permissions"
import type { QueueKey } from "@/lib/office-queues"
import { CountBadge } from "@/components/office/count-badge"
import { EmptyState } from "@/components/office/empty-state"
import { CommandPalette } from "@/components/office/command-palette"
import { PendingApprovalNotice } from "@/components/office/pending-approval-notice"
import { TopbarContext } from "@/components/office/topbar"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { KeptPages, isKeptPage, openKeptPage } from "@/components/office/kept-pages"
import { NAV_GROUPS, ROLE_LABELS, isOfficePath, navEntryFor, permissionForPath, type NavItem } from "@/lib/office-nav"

interface OfficeDashboardLayoutProps {
  children: React.ReactNode
}

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar"
const ITEM = "flex min-h-10 items-center gap-2.5 rounded-xl px-3 text-sm font-semibold transition-colors"
const ON = "bg-ink text-white"
const OFF = "text-muted-foreground hover:bg-muted hover:text-foreground"

const OPEN_KEY = "office.nav.open"

/** Which groups are open, kept on this computer. Daily work starts open; the rest open when needed. */
function useOpenGroups(current: string | undefined) {
  const [open, setOpen] = useState<string[]>(["work"])
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(OPEN_KEY) || "null")
      if (Array.isArray(saved)) setOpen(saved.filter((k) => typeof k === "string"))
    } catch { /* storage blocked: keep the default */ }
  }, [])
  // The group of the page being shown opens by itself; it can still be closed afterwards.
  useEffect(() => { if (current) setOpen((o) => (o.includes(current) ? o : [...o, current])) }, [current])
  const toggle = (key: string) => {
    const next = open.includes(key) ? open.filter((k) => k !== key) : [...open, key]
    setOpen(next)
    try { localStorage.setItem(OPEN_KEY, JSON.stringify(next)) } catch { /* not kept */ }
  }
  return { open, toggle }
}

function NavRow({ href, name, icon: Icon, on, queues = [], onNavigate }: { href: string; name: string; icon: NavItem["icon"]; on: boolean; queues?: QueueKey[]; onNavigate: () => void }) {
  return (
    <Link href={href} onClick={(e) => { onNavigate(); if (isKeptPage(href) && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) { e.preventDefault(); openKeptPage(href) } }} aria-current={on ? "page" : undefined} className={cn(ITEM, FOCUS, "shrink-0", on ? ON : OFF)}>
      <Icon className="size-[18px] shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 break-words leading-tight">{name}</span>
      {queues.length ? <CountBadge queues={queues} className="ml-auto" /> : null}
    </Link>
  )
}

function LanguageMenu() {
  const { locale, setLocale } = useOfficeLocale()
  const name = OFFICE_LOCALES.find((l) => l.code === locale)?.name
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" className="h-10 shrink-0 gap-1.5 rounded-xl" aria-label={t("Language: {name}", { name: name ?? "" })}>
          <Globe className="size-4" aria-hidden />
          <span className="hidden sm:inline">{name}</span>
          <ChevronDown className="size-3.5" aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuRadioGroup value={locale} onValueChange={(v) => setLocale(v as OfficeLocale)}>
          {OFFICE_LOCALES.map((l) => (
            <DropdownMenuRadioItem key={l.code} value={l.code} lang={l.code} className="min-h-10 cursor-pointer">{l.name}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Shown in place of a page the signed-in role has no permission for. */
function NoAccessPage({ role }: { role: string | null }) {
  return (
    <div role="status" className="mx-auto max-w-md space-y-2 py-16" data-testid="no-access">
      <EmptyState
        icon={Lock}
        title={t("You do not have access to this page")}
        hint={role ? t("The {role} role cannot use this area. Ask a super admin if you need it.", { role: t(ROLE_LABELS[role] ?? role) }) : t("Ask a super admin if you need it.")}
        action={
          <Button asChild variant="outline">
            <Link href="/dashboard">{t("Back to dashboard")}</Link>
          </Button>
        }
      />
    </div>
  )
}

/** Sidebar, top bar and the page, mounted once around every signed-in page so moving between them never rebuilds it. */
export function OfficeShell({ children }: OfficeDashboardLayoutProps) {
  return isOfficePath(usePathname()) ? <OfficeDashboardLayout>{children}</OfficeDashboardLayout> : <>{children}</>
}

function OfficeDashboardLayout({ children }: OfficeDashboardLayoutProps) {
  const pathname = usePathname()
  const router = useRouter()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [titleSlot, setTitleSlot] = useState<HTMLDivElement | null>(null)
  const [actionsSlot, setActionsSlot] = useState<HTMLDivElement | null>(null)
  const slots = useMemo(() => ({ title: titleSlot, actions: actionsSlot }), [titleSlot, actionsSlot])
  const { signOut } = useAuth()
  const perms = usePermissions()
  const [searchOpen, setSearchOpen] = useState(false)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); setSearchOpen((o) => !o) }
      if (e.key === "Escape") setSidebarOpen(false)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])
  useEffect(() => setSidebarOpen(false), [pathname])

  // while permissions load show every link (the API still enforces); once loaded, hide what the role cannot use
  const groups = useMemo(
    () =>
      NAV_GROUPS.map((group) => ({
        group,
        items: group.items
          .map((item) => ({ item, pages: item.pages.filter((p) => !perms.ready || perms.can(p.permission)) }))
          .filter((x) => x.pages.length > 0),
      })).filter((g) => g.items.length > 0),
    [perms],
  )
  const dashboardActive = pathname === "/" || pathname === "/dashboard"
  const here = navEntryFor(pathname)
  const nav = useOpenGroups(here?.group.key)

  const needed = permissionForPath(pathname)
  const blocked = perms.ready && needed !== null && !perms.can(needed)
  const allowed = (href: string) => { const p = permissionForPath(href); return p === null || (perms.ready && perms.can(p)) }
  const main = useRef<HTMLElement>(null)
  const scrolled = useRef<Record<string, number>>({})
  useLayoutEffect(() => { if (main.current) main.current.scrollTop = scrolled.current[pathname ?? ""] ?? 0 }, [pathname])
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
  const close = () => setSidebarOpen(false)

  return (
    <TopbarContext.Provider value={slots}>
      <div className="flex h-dvh bg-background">
        <a
          href="#office-main"
          className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[60] focus:rounded-md focus:bg-card focus:px-3 focus:py-2 focus:text-sm focus:shadow-md"
        >
          {t("Skip to content")}
        </a>

        {sidebarOpen ? <div className="fixed inset-0 z-40 bg-ink/55 lg:hidden" onClick={close} aria-hidden /> : null}

        <div
          id="office-sidebar"
          className={cn(
            "fixed inset-y-0 left-0 z-50 flex w-[232px] flex-col border-r bg-sidebar transition-transform duration-300 ease-in-out",
            sidebarOpen ? "translate-x-0" : "invisible -translate-x-full lg:visible lg:translate-x-0",
          )}
        >
          <div className="flex shrink-0 items-start justify-between px-6 pb-2 pt-4">
            <Link href="/dashboard" className={cn("rounded-md", FOCUS)} aria-label={t("Ciuna Office, go to dashboard")}>
              <BrandLogo size="md" />
            </Link>
            <Button variant="ghost" size="icon" className="-mr-3 lg:hidden" onClick={close} aria-label={t("Close menu")}>
              <X className="h-5 w-5" aria-hidden />
            </Button>
          </div>

          <nav className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-4" aria-label="Office">
            <NavRow href="/dashboard" name={t("Dashboard")} icon={LayoutDashboard} on={dashboardActive} onNavigate={close} />
            {groups.map(({ group, items }) => {
              const isOpen = nav.open.includes(group.key)
              const waiting = items.flatMap(({ pages }) => pages.flatMap((p) => (p.queue ? [p.queue] : [])))
              return (
                <section key={group.key} data-nav-group={group.key} className="flex flex-col gap-0.5 pt-1.5">
                  <button
                    type="button"
                    onClick={() => nav.toggle(group.key)}
                    aria-expanded={isOpen}
                    aria-controls={`nav-${group.key}`}
                    className={cn("flex min-h-10 w-full items-center gap-2 rounded-xl px-3 text-left text-[13px] font-bold text-foreground transition-colors hover:bg-muted", FOCUS)}
                  >
                    <span className="min-w-0 flex-1 break-words leading-tight">{t(group.name)}</span>
                    {!isOpen && waiting.length ? <CountBadge queues={waiting} /> : null}
                    <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", !isOpen && "-rotate-90")} aria-hidden />
                  </button>
                  <div id={`nav-${group.key}`} hidden={!isOpen} className={cn("flex-col gap-0.5", isOpen && "flex")}>
                    {items.map(({ item, pages }) => (
                      <NavRow key={item.name} href={pages[0]!.href} name={t(item.name)} icon={item.icon} queues={pages.flatMap((p) => (p.queue ? [p.queue] : []))} on={here?.item === item} onNavigate={close} />
                    ))}
                  </div>
                </section>
              )
            })}
          </nav>
        </div>

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden lg:ml-[232px]">
          <header className="flex shrink-0 items-center gap-3 px-4 pb-1 pt-4 md:px-8 lg:pt-5">
            <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setSidebarOpen(true)} aria-label={t("Open menu")} aria-expanded={sidebarOpen} aria-controls="office-sidebar">
              <Menu className="h-5 w-5" aria-hidden />
            </Button>
            <div ref={setTitleSlot} className="hidden max-w-[360px] shrink-0 empty:hidden lg:mr-1 lg:block" />
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden h-10 min-w-0 max-w-[420px] flex-1 items-center gap-2 rounded-xl border bg-card px-3 text-sm text-muted-foreground transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:flex"
              aria-label={t("Search merchants, orders and payouts (Cmd or Ctrl K)")}
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              <span className="flex-1 min-w-0 break-words text-left">{t("Jump to anything")}</span>
              <kbd className="rounded-md border px-1.5 text-[11px]">⌘K</kbd>
            </button>
            <div className="ml-auto flex min-w-0 items-center gap-2">
              <div ref={setActionsSlot} className="hidden items-center gap-2 lg:flex" />
              <LanguageMenu />
              <Button variant="ghost" size="icon" className="sm:hidden" aria-label={t("Search")} onClick={() => setSearchOpen(true)}>
                <Search className="h-5 w-5" aria-hidden />
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button type="button" className={cn("flex size-[34px] shrink-0 items-center justify-center rounded-full bg-refer-surface text-[13px] font-bold text-refer", FOCUS)} aria-label={t("Account menu")}>
                    {(who || "?").trim().split(/\s+/).slice(0, 2).map((w) => w.charAt(0)).join("").toUpperCase()}
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64">
                  <DropdownMenuLabel>
                    <p className="min-w-0 break-words text-sm font-semibold" title={who ?? undefined}>{who ?? t("Signed in")}</p>
                    {perms.role ? <p className="text-xs font-normal text-muted-foreground" data-testid="role-chip">{t(ROLE_LABELS[perms.role] ?? perms.role)}</p> : null}
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild className="min-h-10 cursor-pointer">
                    <Link href="/security"><ShieldCheck className="mr-2 h-4 w-4" aria-hidden />{t("Two-step sign-in")}</Link>
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => void handleLogout()} className="min-h-10 cursor-pointer">
                    <LogOut className="mr-2 h-4 w-4" aria-hidden />{t("Log out")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <main ref={main} onScroll={(e) => { scrolled.current[pathname ?? ""] = e.currentTarget.scrollTop }} id="office-main" tabIndex={-1} className="min-h-0 flex-1 overflow-y-auto focus:outline-none">
            <div className="mx-auto w-full max-w-[1440px] px-4 py-4 md:px-8">
              {blocked ? <NoAccessPage role={perms.role} /> : isKeptPage(pathname) ? null : children}
              <KeptPages pathname={blocked ? null : pathname} allowed={allowed} />
            </div>
          </main>
        </div>
        <PendingApprovalNotice />
        <CommandPalette open={searchOpen} onOpenChange={setSearchOpen} />
      </div>
    </TopbarContext.Provider>
  )
}
