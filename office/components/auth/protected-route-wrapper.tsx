"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useAuth } from "@/lib/auth-context"
import { needsCode } from "@/lib/two-step"
import { useRouteProtection } from "@/hooks/use-route-protection"
import { OfficeAuthLoadingSkeleton } from "@/components/office-auth-loading-skeleton"

const PROTECTED_PATHS = [
  "/dashboard",
  "/food",
  "/mart",
  "/products",
  "/assistant",
  "/experts",
  "/bookings",
  "/kyc",
  "/compliance",
  "/users",
  "/settings",
  "/transactions",
  "/orders",
  "/referrals",
  "/marketplace",
  "/merchants",
  "/kyb",
  "/finance",
  "/fees",
  "/audit",
  "/reviews",
  "/support",
  "/catalog-review",
  "/analytics",
  "/rates",
  "/approvals",
  "/limits",
  "/deletions",
  "/security",
]

function isProtectedPath(pathname: string | null): boolean {
  if (!pathname) return false
  return PROTECTED_PATHS.some((p) => pathname === p || pathname.startsWith(p + "/"))
}

export function ProtectedRouteWrapper({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  // Who may open a page is decided by the layout guard (`permissionForPath` in lib/office-nav.ts: /settings needs
  // settings.manage), which shows the no-access screen. Redirecting here sent non-super-admins to the dashboard instead.
  const { isChecking } = useRouteProtection({
    requireAuth: true,
    adminOnly: true,
    redirectTo: "/auth/login",
  })

  // A session that stopped at the password step goes back to sign-in for the code; the API refuses it anyway.
  const { user } = useAuth()
  const router = useRouter()
  const [checked, setChecked] = useState<string | null>(null)
  const userId = user?.id ?? null
  useEffect(() => {
    if (!userId) return
    let live = true
    void needsCode().then((needs) => {
      if (!live) return
      if (needs) router.replace("/auth/login")
      else setChecked(userId)
    })
    return () => { live = false }
  }, [userId, router])

  if (!isProtectedPath(pathname)) {
    return <>{children}</>
  }

  if (isChecking || (userId && checked !== userId)) {
    return <OfficeAuthLoadingSkeleton />
  }

  return <>{children}</>
}
