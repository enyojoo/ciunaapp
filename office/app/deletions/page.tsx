"use client"

import { useCallback, useEffect, useState } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { UserX, RotateCcw } from "lucide-react"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { DetailRow } from "@/components/finance/finance-ui"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Button } from "@/components/ui/button"
import { api, formatDateTime } from "@/components/merchants/merchant-lib"
import { usePermissions } from "@/lib/permissions"
import { t } from "@/lib/i18n"

interface Row { user_id: string; reason: string | null; requested_at: string; purge_after: string; customer: { name: string | null; email: string | null } }

export default function DeletionsPage() {
  const { can } = usePermissions()
  const canManage = can("users.manage")
  const [rows, setRows] = useState<Row[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const current = rows.find((r) => r.user_id === openId) ?? null
  const shown = useLastValue(current)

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
      <div className="space-y-6">
        <PageHeader title={t("Account deletions")} description={t("Accounts closed by the customer. Personal data is removed on the date shown. Restore one before then if the customer changed their mind.")} />
        {error ? (
          <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
            <span>{error}</span>
            <Button size="sm" variant="outline" onClick={() => void load()}>{t("Retry")}</Button>
          </div>
        ) : null}
        {loading ? (
          <div className="space-y-3" aria-busy="true" aria-label={t("Loading account deletions")}>
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-12 w-full" />)}
          </div>
        ) : rows.length === 0 ? (
          <Card className="py-0"><EmptyState icon={UserX} title={t("No accounts are waiting to be deleted")} hint={t("When a customer closes their account it appears here until its data is removed.")} /></Card>
        ) : (
          <Card className="gap-0 overflow-hidden py-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Customer")}</TableHead>
                  <TableHead>{t("Asked")}</TableHead>
                  <TableHead>{t("Data removed")}</TableHead>
                  <TableHead>{t("Reason")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <RecordRow key={r.user_id} onOpen={() => { setError(null); setOpenId(r.user_id) }}>
                    <TableCell className="max-w-[18rem]">
                      <div className="min-w-0 break-words font-medium">{r.customer.name || t("No name")}</div>
                      <div className="min-w-0 break-words text-xs text-muted-foreground" title={r.customer.email ?? undefined}>{r.customer.email}</div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDateTime(r.requested_at)}</TableCell>
                    <TableCell className="whitespace-nowrap">{formatDateTime(r.purge_after)}</TableCell>
                    <TableCell className="max-w-xs min-w-0 break-words text-muted-foreground" title={r.reason ?? undefined}>{r.reason || "-"}</TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}
      </div>
      <Sheet
        open={Boolean(current)}
        onOpenChange={(o) => { if (!o) setOpenId(null) }}
        title={shown?.customer.name || t("No name")}
        description={shown?.customer.email ?? undefined}
        footer={shown && canManage ? (
          <Button variant="outline" disabled={busy === shown.user_id} onClick={() => void restore(shown.user_id)}><RotateCcw aria-hidden />{busy === shown.user_id ? t("Restoring…") : t("Restore")}</Button>
        ) : null}
      >
        {shown && (
          <div className="space-y-4">
            {error ? <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{error}</p> : null}
            <dl className="divide-y">
              <DetailRow label={t("Asked")}>{formatDateTime(shown.requested_at)}</DetailRow>
              <DetailRow label={t("Data removed")}>{formatDateTime(shown.purge_after)}</DetailRow>
              <DetailRow label={t("Reason")}>{shown.reason || "-"}</DetailRow>
            </dl>
          </div>
        )}
      </Sheet>
    </OfficeDashboardLayout>
  )
}
