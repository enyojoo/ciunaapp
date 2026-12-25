"use client"

import { Suspense, lazy, useEffect, useRef, useState, type ComponentType } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { PageShown } from "@/components/office/page-shown"
import { SectionTabs, tabId } from "@/components/office/section-tabs"
import { navEntryFor } from "@/lib/office-nav"
import { t } from "@/lib/i18n"

/**
 * Every sidebar page and tab. The shell mounts a page the first time it is opened and then keeps it, hidden, so coming
 * back shows it at once with its filters as they were. The other tabs of an entry load right after the one opened.
 */
const LOADERS: Record<string, () => Promise<{ default: ComponentType }>> = {
  "/dashboard": () => import("@/components/screens/dashboard"),
  "/catalog-review": () => import("@/components/screens/catalog-review"),
  "/kyc": () => import("@/components/screens/kyc"),
  "/approvals": () => import("@/components/screens/approvals"),
  "/deletions": () => import("@/components/screens/deletions"),
  "/support": () => import("@/components/screens/support"),
  "/assistant": () => import("@/components/screens/assistant"),
  "/users": () => import("@/components/screens/users"),
  "/merchants": () => import("@/components/screens/merchants"),
  "/reviews": () => import("@/components/screens/reviews"),
  "/kyb": () => import("@/components/screens/kyb"),
  "/experts/profiles": () => import("@/components/screens/expert-profiles"),
  "/experts/services": () => import("@/components/screens/expert-services"),
  "/compliance": () => import("@/components/screens/compliance"),
  "/transactions": () => import("@/components/screens/transactions"),
  "/marketplace": () => import("@/components/screens/marketplace"),
  "/bookings": () => import("@/components/screens/bookings"),
  "/finance/payouts": () => import("@/components/screens/payouts"),
  "/rates": () => import("@/components/screens/rates"),
  "/fees": () => import("@/components/screens/fees"),
  "/fees/settings": () => import("@/components/screens/payout-rules"),
  "/limits": () => import("@/components/screens/limits"),
  "/food/products": () => import("@/components/screens/food-products"),
  "/food/vendors": () => import("@/components/screens/food-vendors"),
  "/mart/products": () => import("@/components/screens/mart-products"),
  "/mart/vendors": () => import("@/components/screens/mart-vendors"),
  "/categories": () => import("@/components/screens/categories"),
  "/cities": () => import("@/components/screens/cities"),
  "/home-slides": () => import("@/components/screens/home-slides"),
  "/announcements": () => import("@/components/screens/announcements"),
  "/analytics": () => import("@/components/screens/analytics"),
  "/referrals": () => import("@/components/screens/referrals"),
  "/audit": () => import("@/components/screens/audit"),
  "/settings": () => import("@/components/screens/settings"),
}
const SCREENS = Object.fromEntries(Object.entries(LOADERS).map(([href, load]) => [href, lazy(load)]))

/** Pages kept at once; the longest unused go first. */
const MOST = 16

export const isKeptPage = (pathname: string | null): pathname is string => !!pathname && pathname in LOADERS

/** Goes to a kept page without asking the server for anything. Next keeps usePathname in step with pushState. */
export function openKeptPage(href: string) {
  if (window.location.pathname !== href) window.history.pushState(null, "", href)
}

export function KeptPages({ pathname, allowed }: { pathname: string | null; /** pages this person may open */ allowed: (href: string) => boolean }) {
  const current = isKeptPage(pathname) ? pathname : null
  // Least recently opened first.
  const [kept, setKept] = useState<string[]>([])
  const [versions, setVersions] = useState<Record<string, number>>({})
  const before = useRef<Set<string>>(new Set())
  const tabs = (current && navEntryFor(current)?.item.pages.map((p) => p.href).filter(allowed)) || []

  if (current && kept[kept.length - 1] !== current) setKept([...kept.filter((h) => h !== current), current].slice(-MOST))

  // A link such as /users?user=<id> has to be read again by a page that is already loaded.
  useEffect(() => {
    if (current && before.current.has(current) && window.location.search) setVersions((v) => ({ ...v, [current]: (v[current] ?? 0) + 1 }))
  }, [current])
  useEffect(() => { before.current = new Set(kept) }, [kept])

  // The page being opened goes first; its other tabs follow once it has started.
  const others = tabs.filter((h) => h !== current).join(" ")
  useEffect(() => {
    if (!others) return
    const timer = setTimeout(() => setKept((k) => {
      const missing = others.split(" ").filter((h) => !k.includes(h))
      return missing.length ? [...missing, ...k].slice(-MOST) : k
    }), 250)
    return () => clearTimeout(timer)
  }, [others])

  // Fetch the code of the other pages while the browser is idle, so a first visit waits only for its data.
  useEffect(() => {
    let live = true
    const timer = setTimeout(async () => {
      for (const [href, load] of Object.entries(LOADERS)) {
        if (!live) return
        if (allowed(href)) await load().catch(() => undefined)
      }
    }, 1500)
    return () => { live = false; clearTimeout(timer) }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per sign-in
  }, [])

  return (
    <>
      {current && tabs.length > 1 ? <SectionTabs pathname={current} /> : null}
      {Object.keys(LOADERS).filter((h) => kept.includes(h) && allowed(h)).map((href) => {
        const Screen = SCREENS[href]!
        const shown = href === current
        const inTabs = shown && tabs.length > 1
        return (
          <div key={`${href}:${versions[href] ?? 0}`} data-page={href} hidden={!shown} {...(inTabs ? { role: "tabpanel", id: `panel-${tabId(href)}`, "aria-labelledby": `tab-${tabId(href)}` } : {})}>
            <PageShown.Provider value={shown}>
              <Suspense fallback={<div className="space-y-4" aria-busy="true" aria-label={t("Loading")}><Skeleton className="h-10 w-72 max-w-full" /><Skeleton className="h-72 w-full rounded-xl" /></div>}>
                <Screen />
              </Suspense>
            </PageShown.Provider>
          </div>
        )
      })}
    </>
  )
}
