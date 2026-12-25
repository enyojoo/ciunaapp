"use client"

import { useOnReturn, usePageShownRef } from "@/components/office/page-shown"
import { useCallback, useEffect, useState } from "react"
import { ShieldCheck } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { StatusBadge } from "@/components/ui/status-badge"
import { Textarea } from "@/components/ui/textarea"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { EmptyState } from "@/components/office/empty-state"
import { RecordRow } from "@/components/office/record-row"
import { ActionRow, GroupTitle, Row, Rows, ago } from "@/components/records/record-ui"
import { api, formatDateTime, jsonBody } from "@/components/merchants/merchant-lib"
import { HoldButton } from "@/components/transactions/transaction-hold"
import { usePermissions } from "@/lib/permissions"
import { intlLocale, t, tn } from "@/lib/i18n"

type Status = "open" | "escalated" | "cleared"
interface Alert {
  id: string; ref: string; rule_key: string; user_id: string; transaction_id: string; status: Status; created_at: string
  details: Record<string, any>
  escalated_by_name: string | null; escalated_at: string | null; escalation_note: string | null
  cleared_by_name: string | null; cleared_at: string | null; clear_note: string | null
  user: { first_name?: string; last_name?: string; email?: string } | null
  transfer: { status: string; send_amount: number; send_currency: string; created_at: string } | null
}
interface Evidence { totals: Record<string, { amount: number; count: number }>; earlierAlerts: number; kyc: { type: string; status: string }[] }

const money = (n: number, currency: string) => `${Number(n).toLocaleString(intlLocale("en-US"), { maximumFractionDigits: 2 })} ${currency}`
const person = (a: Alert) => [a.user?.first_name, a.user?.last_name].filter(Boolean).join(" ") || a.user?.email || a.user_id
/** Open longer than a day. */
const late = (a: Alert) => a.status !== "cleared" && Date.now() - new Date(a.created_at).getTime() > 24 * 3600_000

export function ruleText(a: Pick<Alert, "rule_key" | "details">): string {
  const d = a.details || {}
  if (a.rule_key === "large_transfer") return t("Large transfer")
  if (a.rule_key === "new_account") return t("Large first transfers")
  if (a.rule_key === "velocity") return tn(Number(d.hours) || 1, "{count} transfers in {n} hour", "{count} transfers in {n} hours", { count: d.count ?? "", n: d.hours ?? 1 })
  if (a.rule_key === "shared_recipient") return t("{n} customers paid the same recipient", { n: d.customers ?? "" })
  return a.rule_key
}

function AlertStatus({ alert }: { alert: Alert }) {
  if (alert.status === "cleared") return <StatusBadge tone="success">{t("Cleared##alerts")}</StatusBadge>
  if (late(alert)) return <StatusBadge tone="destructive">{t("Overdue")}</StatusBadge>
  return <StatusBadge tone="warning">{alert.status === "escalated" ? t("Escalated") : t("In review##compliance")}</StatusBadge>
}

const EMPTY: Record<Status, [string, string]> = {
  open: ["No open alerts", "New ones appear here within a minute of the transfer."],
  escalated: ["No open cases", "An alert someone escalates becomes a case."],
  cleared: ["Nothing cleared yet", "Decided alerts are kept here with their notes."],
}

export function AlertsPanel({ status, onCounts }: { status: Status; onCounts: (c: { open: number; escalated: number }) => void }) {
  const { can } = usePermissions()
  const onScreen = usePageShownRef()
  const [rows, setRows] = useState<Alert[] | null>(null)
  const [available, setAvailable] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [evidence, setEvidence] = useState<Evidence | null>(null)
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [decideError, setDecideError] = useState<string | null>(null)
  const shown = useLastValue(rows?.find((r) => r.id === openId) ?? null)

  const load = useCallback(async () => {
    const r = await api<{ available: boolean; alerts: Alert[]; counts: { open: number; escalated: number } }>(`/api/admin/compliance/alerts?status=${status}`)
    if (!r.ok) { setError(r.error); setRows((x) => x ?? []); return }
    setError(null)
    setAvailable(r.data.available === true)
    setRows([...(r.data.alerts || [])])
    onCounts({ open: Number(r.data.counts?.open) || 0, escalated: Number(r.data.counts?.escalated) || 0 })
  }, [status, onCounts])
  useEffect(() => {
    void load()
    const timer = setInterval(() => { if (onScreen.current && document.visibilityState === "visible") void load() }, 60_000)
    return () => clearInterval(timer)
  }, [load])

  useOnReturn(load)
  const open = async (a: Alert) => {
    setOpenId(a.id); setEvidence(null); setNote(""); setDecideError(null)
    const r = await api<Evidence>(`/api/admin/compliance/alerts/${a.id}`)
    if (r.ok) setEvidence(r.data)
    else setDecideError(r.error)
  }
  const decide = async (action: "escalate" | "clear") => {
    if (!shown) return
    setBusy(true); setDecideError(null)
    const r = await api(`/api/admin/compliance/alerts/${shown.id}`, jsonBody("POST", { action, note: note.trim() }))
    setBusy(false)
    if (!r.ok) { setDecideError(r.error); return }
    setOpenId(null)
    await load()
  }

  if (rows === null) return <Skeleton className="h-40 w-full rounded-xl" aria-label={t("Loading alerts")} />
  const kyc = (type: string) => evidence?.kyc.find((k) => k.type === type)?.status
  const canDecide = can("compliance.manage") && shown?.status !== "cleared"
  const moving = shown?.transfer && ["pending", "processing"].includes(shown.transfer.status)
  return (
    <div className="space-y-4">
      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
          <span>{error}</span><Button size="sm" variant="outline" onClick={() => void load()}>{t("Retry")}</Button>
        </div>
      ) : null}
      {!available ? <p role="status" className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text">{t("Alerts are not on yet: the database update office-controls.sql has not been run.")}</p> : null}
      <Card className="gap-0 overflow-hidden py-0">
        {rows.length === 0 ? <EmptyState icon={ShieldCheck} title={t(EMPTY[status][0])} hint={t(EMPTY[status][1])} /> : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("Alert")}</TableHead><TableHead>{t("Customer")}</TableHead><TableHead>{t("Rule")}</TableHead>
                <TableHead className="text-right">{t("Transfer")}</TableHead><TableHead className="text-right">{t("Age")}</TableHead><TableHead>{t("Status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((a) => (
                <RecordRow key={a.id} data-state={openId === a.id ? "selected" : undefined} onOpen={() => void open(a)}>
                  <TableCell className="whitespace-nowrap font-medium">{a.ref}</TableCell>
                  <TableCell className="min-w-[140px] break-words">{person(a)}</TableCell>
                  <TableCell className="min-w-[180px]">{ruleText(a)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">{a.transfer ? money(a.transfer.send_amount, a.transfer.send_currency) : "—"}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">{ago(a.created_at)}</TableCell>
                  <TableCell><AlertStatus alert={a} /></TableCell>
                </RecordRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Sheet
        open={!!openId}
        onOpenChange={(o) => { if (!o) setOpenId(null) }}
        title={shown ? <span className="flex flex-wrap items-center gap-2">{shown.ref} · {person(shown)}<AlertStatus alert={shown} /></span> : ""}
        description={shown ? ruleText(shown) : undefined}
        bodyClassName="space-y-5"
        footer={canDecide ? (
          <div className={shown?.status === "open" ? "grid w-full grid-cols-2 gap-2" : "w-full"}>
            {shown?.status === "open" ? <Button size="lg" variant="secondary" className="bg-destructive-surface text-destructive-text hover:bg-destructive-surface" disabled={busy || note.trim().length < 3} onClick={() => void decide("escalate")}>{t("Escalate")}</Button> : null}
            <Button size="lg" className="w-full" disabled={busy || note.trim().length < 3} onClick={() => void decide("clear")}>{shown?.status === "escalated" ? t("Close case") : t("Clear alert")}</Button>
          </div>
        ) : undefined}
      >
        {shown ? (
          <>
            {decideError ? <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{decideError}</p> : null}
            <section>
              <GroupTitle>{t("Evidence")}</GroupTitle>
              <Rows>
                <Row label={t("Transfer")} meta={[shown.transaction_id, shown.transfer ? formatDateTime(shown.transfer.created_at) : null].filter(Boolean).join(" · ")}>{shown.transfer ? money(shown.transfer.send_amount, shown.transfer.send_currency) : "—"}</Row>
                {shown.details?.limit ? <Row label={t("Rule amount")}>{money(shown.details.limit, shown.details.currency)}</Row> : null}
                {shown.details?.account_days !== undefined ? <Row label={t("Account age")}>{tn(Number(shown.details.account_days), "{n} day", "{n} days", { n: Number(shown.details.account_days) })}</Row> : null}
                <Row label={t("Previous 30 days")}>
                  {!evidence ? "—" : Object.keys(evidence.totals).length === 0 ? t("No transfers") : Object.entries(evidence.totals).map(([c, v]) => `${money(v.amount, c)} (${v.count})`).join(", ")}
                </Row>
                <Row label={t("Other alerts")}>{evidence ? evidence.earlierAlerts : "—"}</Row>
                {(["identity", "address"] as const).map((k) => <Row key={k} label={k === "identity" ? t("Identity") : t("Address")}>{!evidence ? "—" : kyc(k) ? t(({ approved: "Approved##kyc", rejected: "Rejected##kyc", in_review: "In review##kyc" } as Record<string, string>)[kyc(k)!] ?? "Pending##kyc") : t("Not submitted")}</Row>)}
              </Rows>
              <div className="divide-y border-t">
                <ActionRow label={t("Open the transfer")} href={`/transactions/${encodeURIComponent(shown.transaction_id)}`} />
                <ActionRow label={t("Open the customer record")} href={`/users?user=${shown.user_id}`} />
              </div>
              {moving && can("transactions.manage") ? <div className="pt-3"><HoldButton transactionId={shown.transaction_id} held={false} /></div> : null}
            </section>
            {shown.escalation_note ? <NoteBlock title={t("Escalated by {name}", { name: shown.escalated_by_name ?? "—" })} at={shown.escalated_at} text={shown.escalation_note} /> : null}
            {shown.clear_note ? <NoteBlock title={t("Cleared by {name}", { name: shown.cleared_by_name ?? "—" })} at={shown.cleared_at} text={shown.clear_note} /> : null}
            {canDecide ? (
              <div className="space-y-2">
                <Label htmlFor="alert-note">{t("Case note")}</Label>
                <Textarea id="alert-note" rows={3} maxLength={2000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Why this decision")} />
                <p className="text-xs text-muted-foreground">{shown.status === "escalated" ? t("Someone other than the person who escalated it closes a case. Only staff see this note.") : t("Needed to escalate or clear. Only staff see it.")}</p>
              </div>
            ) : null}
          </>
        ) : null}
      </Sheet>
    </div>
  )
}

function NoteBlock({ title, at, text }: { title: string; at: string | null; text: string }) {
  return (
    <section className="space-y-1">
      <GroupTitle>{title}</GroupTitle>
      <p className="whitespace-pre-wrap break-words text-sm">{text}</p>
      {at ? <p className="text-xs text-muted-foreground">{formatDateTime(at)}</p> : null}
    </section>
  )
}
