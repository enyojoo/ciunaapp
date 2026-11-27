"use client"

import { useCallback, useEffect, useState } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { UserX, RotateCcw } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Button } from "@/components/ui/button"
import { api, formatDateTime } from "@/components/merchants/merchant-lib"
import { usePermissions } from "@/lib/permissions"

interface Row { user_id: string; reason: string | null; requested_at: string; purge_after: string; customer: { name: string | null; email: string | null } }

export default function DeletionsPage() {
  const { can } = usePermissions()
  const canManage = can("users.manage")
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await api<{ deletions: Row[] }>("/api/admin/account-deletions")
    if (res.ok) { setRows(res.data.deletions); setError(null) } else setError(res.error)
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const restore = async (id: string) => {
    setBusy(id); setError(null)
    const res = await api(`/api/admin/account-deletions/${id}`, { method: "POST" })
    setBusy(null)
    if (res.ok) await load(); else setError(res.error)
  }

  return (
    <OfficeDashboardLayout>
      <div className="mx-auto w-full max-w-3xl space-y-6">
        <PageHeader title="Account deletions" description="Accounts closed by the customer. Personal data is removed on the date shown. Restore one before then if the customer changed their mind." />
        {error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => void load()}>Retry</Button>
          </div>
        ) : null}
        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label="Loading account deletions">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20 w-full rounded-xl" />)}
          </div>
        ) : rows.length === 0 ? (
          <Card className="py-0"><EmptyState icon={UserX} title="No accounts are waiting to be deleted" hint="When a customer closes their account it appears here until its data is removed." /></Card>
        ) : (
          <ul className="space-y-3">
            {rows.map((r) => (
              <li key={r.user_id}>
                <Card className="flex-row flex-wrap items-center justify-between gap-3 p-4">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-medium" title={`${r.customer.name || "No name"} ${r.customer.email || ""}`}>{r.customer.name || "No name"} <span className="font-normal text-muted-foreground">{r.customer.email}</span></p>
                    <p className="text-xs text-muted-foreground">Asked {formatDateTime(r.requested_at)}. Data removed {formatDateTime(r.purge_after)}.</p>
                    {r.reason ? <p className="text-sm">Reason: {r.reason}</p> : null}
                  </div>
                  {canManage ? <Button size="sm" variant="outline" className="min-h-10" disabled={busy === r.user_id} onClick={() => void restore(r.user_id)}><RotateCcw aria-hidden />{busy === r.user_id ? "Restoring…" : "Restore"}</Button> : null}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </div>
    </OfficeDashboardLayout>
  )
}
