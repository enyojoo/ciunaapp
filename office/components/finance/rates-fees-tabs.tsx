"use client"

import Link from "next/link"
import { usePermissions } from "@/lib/permissions"
import { cn } from "@/lib/utils"
import { t } from "@/lib/i18n"

/** The section chips of the OfficeRatesFees and OfficeLimits cards. Each opens its own page and shows only to roles that can open it. */
const SECTIONS = [
  { href: "/rates", label: "Rates", permission: "rates.manage" },
  { href: "/fees", label: "Fees", permission: "finance.manage" },
  { href: "/limits", label: "Limits", permission: "settings.manage" },
  { href: "/audit", label: "History", permission: "audit.read" },
]

export function RatesFeesTabs({ current }: { current: "/rates" | "/fees" | "/limits" }) {
  const { can } = usePermissions()
  return (
    <nav aria-label={t("Rates and fees sections")} className="flex flex-wrap gap-2">
      {SECTIONS.filter((s) => s.href === current || can(s.permission)).map((s) => (
        <Link
          key={s.href}
          href={s.href}
          aria-current={s.href === current ? "page" : undefined}
          className={cn(
            "inline-flex h-9 items-center rounded-full border px-3.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            s.href === current ? "border-ink bg-ink text-white" : "border-border bg-card text-foreground hover:bg-muted",
          )}
        >
          {t(s.label)}
        </Link>
      ))}
    </nav>
  )
}
