"use client"
import * as React from "react"
import { usePathname } from "next/navigation"
import { RequirePermission } from "@/components/no-access"

/** Which permission opens which section. Pages that guard themselves are listed too, so the lock screen is the same everywhere. */
const ROUTES: Array<[prefix: string, permission: string]> = [
  ["/catalog", "catalog"],
  ["/services", "catalog"],
  ["/availability", "availability"],
  ["/bookings", "orders"],
]

export function RouteGuard({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const hit = ROUTES.find(([p]) => pathname === p || pathname.startsWith(`${p}/`))
  if (!hit) return <>{children}</>
  return <RequirePermission permission={hit[1]}>{children}</RequirePermission>
}
