"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { PENDING_EVENT, PENDING_TEXT } from "@/lib/pending-approval"
import { t } from "@/lib/i18n"

/** Says, on whichever page made the change, that it is waiting for a second person. */
export function PendingApprovalNotice() {
  const [shown, setShown] = useState(false)
  const pathname = usePathname()
  useEffect(() => {
    const show = () => setShown(true)
    window.addEventListener(PENDING_EVENT, show)
    return () => window.removeEventListener(PENDING_EVENT, show)
  }, [])
  if (!shown) return null
  return (
    <div role="status" className="fixed bottom-4 left-1/2 z-[60] flex w-[min(36rem,calc(100vw-2rem))] -translate-x-1/2 flex-wrap items-center justify-between gap-3 rounded-md border bg-warning-surface px-4 py-3 text-sm text-warning-text shadow-lg">
      <span>{t(PENDING_TEXT)}</span>
      <span className="flex gap-2">
        {pathname !== "/approvals" ? <Button asChild size="sm" variant="outline"><Link href="/approvals" onClick={() => setShown(false)}>{t("Approvals")}</Link></Button> : null}
        <Button size="sm" variant="ghost" onClick={() => setShown(false)}>{t("Dismiss")}</Button>
      </span>
    </div>
  )
}
