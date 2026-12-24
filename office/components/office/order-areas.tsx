"use client"

import Link from "next/link"
import { usePermissions } from "@/lib/permissions"
import { cn } from "@/lib/utils"
import { t } from "@/lib/i18n"

const AREAS = [
  { key: "marketplace", href: "/marketplace", label: "Marketplace orders", permission: "orders.manage" },
  { key: "bookings", href: "/bookings", label: "Bookings", permission: "support.read" },
  { key: "assistant", href: "/assistant", label: "Assistant requests", permission: "support.read" },
] as const

/** The three kinds of order, one tap apart (OfficeOrders card). Each stays its own page with its own tools. */
export function OrderAreas({ current }: { current: (typeof AREAS)[number]["key"] }) {
  const { can } = usePermissions()
  const areas = AREAS.filter((a) => can(a.permission))
  if (areas.length < 2) return null
  return (
    <nav aria-label={t("Kinds of order")} className="flex flex-wrap gap-2">
      {areas.map((a) => (
        <Link
          key={a.key}
          href={a.href}
          aria-current={a.key === current ? "page" : undefined}
          className={cn(
            "inline-flex min-h-10 items-center rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            a.key === current ? "border-ink bg-ink text-white" : "bg-card text-muted-foreground hover:text-foreground",
          )}
        >
          {t(a.label)}
        </Link>
      ))}
    </nav>
  )
}
