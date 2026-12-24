"use client"

import { useEffect, useState } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { fapi, formatDateTime } from "@/components/finance/finance-lib"
import { t } from "@/lib/i18n"

interface Change { id?: string; old_email: string; new_email: string; status: string; requested_at: string; confirmed_at: string | null }
const STATUS: Record<string, string> = { requested: "Waiting for confirmation", confirmed: "Confirmed##email", replaced: "Replaced by a newer request" }

/** A customer's sign-in email changes, on the user sheet (users.read). */
export function EmailChanges({ userId }: { userId: string }) {
  const [state, setState] = useState<{ loading: boolean; error: string | null; available: boolean; changes: Change[] }>({ loading: true, error: null, available: true, changes: [] })

  useEffect(() => {
    let live = true
    setState({ loading: true, error: null, available: true, changes: [] })
    void fapi<{ available: boolean; changes: Change[] }>(`/api/admin/users/${userId}/email-changes`).then((r) => {
      if (!live) return
      setState(r.ok
        ? { loading: false, error: null, available: r.data.available !== false, changes: Array.isArray(r.data.changes) ? r.data.changes : [] }
        : { loading: false, error: r.error, available: true, changes: [] })
    })
    return () => { live = false }
  }, [userId])

  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Email changes")}</h3>
      {state.loading ? <Skeleton className="h-8 w-full" />
        : state.error ? <p role="alert" className="text-sm text-destructive-text">{state.error}</p>
        : !state.available ? <p className="text-sm text-muted-foreground">{t("Email change history is not switched on yet: its database update has not been run.")}</p>
        : state.changes.length === 0 ? <p className="text-sm text-muted-foreground">{t("No email changes requested.")}</p>
        : (
          <ul className="divide-y">
            {state.changes.map((c, i) => (
              <li key={c.id ?? i} className="space-y-0.5 py-2 text-sm">
                <p className="break-all font-semibold">{c.old_email} → <span className="font-medium">{c.new_email}</span></p>
                <p className="text-xs text-muted-foreground">
                  {t(STATUS[c.status] || c.status)} • {t("Requested {date}", { date: formatDateTime(c.requested_at) })}
                  {c.confirmed_at ? ` • ${t("Confirmed {date}", { date: formatDateTime(c.confirmed_at) })}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
    </section>
  )
}
