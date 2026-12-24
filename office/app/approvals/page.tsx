"use client"

import { useCallback, useEffect, useState } from "react"
import { CheckCheck } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Skeleton } from "@/components/ui/skeleton"
import { Textarea } from "@/components/ui/textarea"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { DetailRow } from "@/components/finance/finance-ui"
import { api, jsonBody, formatDateTime } from "@/components/merchants/merchant-lib"
import { usePermissions } from "@/lib/permissions"
import { t } from "@/lib/i18n"

interface ChangeRequest {
  id: string
  kind: string
  summary: string
  permission: string
  payload: unknown
  status: string
  requested_at: string
  decided_at: string | null
  decision_reason: string | null
  mine: boolean
}

const STATUSES = ["pending", "approved", "rejected", "cancelled"]
const cap = (v: string) => v.charAt(0).toUpperCase() + v.slice(1)
const kindLabel = (k: string) => t(cap(k.replace(/[._]/g, " ")))
const statusLabel = (s: string) => t(`${cap(s)}##change`)
const EMPTY: Record<string, string> = { approved: "No approved changes", rejected: "No rejected changes", cancelled: "No cancelled changes" }

/** Money changes waiting for a second person, and the switch that turns that requirement on. */
export default function ApprovalsPage() {
  const { can } = usePermissions()
  const canToggle = can("roles.manage")
  const [status, setStatus] = useState("pending")
  const [rows, setRows] = useState<ChangeRequest[] | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const [decideError, setDecideError] = useState<string | null>(null)
  const shown = useLastValue(rows?.find((r) => r.id === openId) ?? null)

  const load = useCallback(async () => {
    setError(null)
    const r = await api<{ enabled: boolean; requests: ChangeRequest[] }>(`/api/admin/approvals?status=${status}`)
    if (r.ok) { setRows(r.data.requests || []); setEnabled(r.data.enabled === true) }
    else { setRows([]); setError(r.error) }
  }, [status])
  useEffect(() => { void load() }, [load])

  const toggle = async (value: boolean) => {
    setError(null); setBusy(true)
    const r = await api<{ enabled: boolean }>("/api/admin/approvals/settings", jsonBody("PUT", { enabled: value }))
    setBusy(false)
    if (!r.ok) { setError(r.error); return }
    setEnabled(r.data.enabled === true)
  }

  const decide = async (action: "approve" | "reject" | "cancel") => {
    if (!shown) return
    setBusy(true); setDecideError(null)
    const r = await api(`/api/admin/approvals/${shown.id}`, jsonBody("POST", { action, reason: reason.trim() }))
    setBusy(false)
    if (!r.ok) { setDecideError(r.error); return }
    setOpenId(null)
    await load()
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={t("Approvals")}
          description={t("Changes to rates, currencies, receiving bank details, fees and limits that wait for a second person.")}
          actions={<Button variant="outline" onClick={() => void load()}>{t("Refresh")}</Button>}
        />

        {canToggle ? (
          <Card className="flex-row items-center justify-between gap-4 px-4 py-4">
            <div>
              <Label htmlFor="maker-checker">{t("Require a second approval")}</Label>
              <p className="text-sm text-muted-foreground">{t("When on, a money change takes effect only after someone else with the same permission approves it.")}</p>
            </div>
            <Switch id="maker-checker" checked={enabled} disabled={busy} onCheckedChange={(v) => void toggle(v)} />
          </Card>
        ) : (
          <p className="text-sm text-muted-foreground">{enabled ? t("A second approval is currently required.") : t("A second approval is currently not required.")}</p>
        )}

        <Tabs value={status} onValueChange={(v) => { setStatus(v); setRows(null) }}>
          <TabsList aria-label={t("Request status")}>
            {STATUSES.map((s) => <TabsTrigger key={s} value={s}>{statusLabel(s)}</TabsTrigger>)}
          </TabsList>
        </Tabs>

        {error ? (
          <p role="alert" className="flex flex-wrap items-center gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void load()}>{t("Retry")}</Button>
          </p>
        ) : null}

        <Card className="gap-0 overflow-hidden py-0">
          {rows === null ? (
            <div className="p-4" aria-busy="true" aria-label={t("Loading approvals")}><Skeleton className="h-10 w-full" /></div>
          ) : rows.length === 0 ? (
            <EmptyState icon={CheckCheck} title={status === "pending" ? t("Nothing waiting") : t(EMPTY[status])} hint={t("Changes appear here when a second approval is required.")} />
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Change##noun")}</TableHead>
                  <TableHead>{t("Kind")}</TableHead>
                  <TableHead>{t("Requested by")}</TableHead>
                  <TableHead>{t("Requested##date")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <RecordRow key={r.id} onOpen={() => { setReason(""); setDecideError(null); setOpenId(r.id) }}>
                    <TableCell className="max-w-[32rem] min-w-0 break-words font-medium" title={r.summary}>{r.summary}</TableCell>
                    <TableCell className="text-muted-foreground">{kindLabel(r.kind)}</TableCell>
                    <TableCell>{r.mine ? t("You") : t("Someone else")}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(r.requested_at)}</TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>

      <Sheet
        open={!!rows?.some((r) => r.id === openId)}
        onOpenChange={(o) => { if (!o) setOpenId(null) }}
        size="lg"
        title={shown ? kindLabel(shown.kind) : t("Change##noun")}
        description={shown ? formatDateTime(shown.requested_at) : undefined}
        bodyClassName="space-y-4"
        footer={shown && shown.status === "pending" ? (
          shown.mine ? (
            <Button variant="outline" disabled={busy} onClick={() => void decide("cancel")}>{t("Cancel my request")}</Button>
          ) : (
            <>
              <Button variant="outline" disabled={busy} onClick={() => void decide("reject")}>{t("Reject")}</Button>
              <Button disabled={busy} onClick={() => void decide("approve")}>{t("Approve and apply")}</Button>
            </>
          )
        ) : null}
      >
        {shown ? (
          <>
            {decideError ? <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{decideError}</p> : null}
            <p className="break-words text-sm font-medium">{shown.summary}</p>
            <dl className="divide-y">
              <DetailRow label={t("Status")}>{statusLabel(shown.status)}</DetailRow>
              <DetailRow label={t("Requested by")}>{shown.mine ? t("You. Someone else has to approve it.") : t("Someone else")}</DetailRow>
              {shown.decision_reason ? <DetailRow label={t("Reason")}>{shown.decision_reason}</DetailRow> : null}
            </dl>
            <div className="space-y-1">
              <h3 className="text-sm font-semibold">{t("What will be written")}</h3>
              <pre className="max-h-72 overflow-auto rounded-md bg-neutral-surface p-3 text-xs text-neutral-text">{JSON.stringify(shown.payload, null, 2)}</pre>
            </div>
            {shown.status === "pending" && !shown.mine ? (
              <div className="space-y-1.5">
                <Label htmlFor="decision-reason">{t("Reason (optional)")}</Label>
                <Textarea id="decision-reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
              </div>
            ) : null}
          </>
        ) : null}
      </Sheet>
    </OfficeDashboardLayout>
  )
}
