"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { usePermissions } from "@/lib/permissions"
import { t } from "@/lib/i18n"

const PAGES = [
  { href: "/experts/profiles", label: "Profiles", permission: "experts.manage" },
  { href: "/experts/services", label: "Services", permission: "experts.manage" },
  { href: "/bookings", label: "Bookings", permission: "support.read" },
] as const

/** Profiles, services and bookings as one row of chips, as on the OfficeExperts card. */
export function ExpertsTabs() {
  const path = usePathname()
  const { can } = usePermissions()
  return (
    <nav aria-label={t("Experts")} className="flex flex-wrap gap-2">
      {PAGES.filter((p) => can(p.permission)).map((p) => {
        const on = path.startsWith(p.href)
        return (
          <Link key={p.href} href={p.href} aria-current={on ? "page" : undefined}
            className={cn("inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring", on ? "border-ink bg-ink text-white" : "border-border bg-card text-foreground hover:bg-muted")}>
            {t(p.label)}
          </Link>
        )
      })}
    </nav>
  )
}
