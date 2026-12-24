"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import { AlertCircle, ArrowLeft, Clock, Receipt, ShieldCheck } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { Panel, Split } from "@/components/office/panel"
import { EmptyState } from "@/components/office/empty-state"
import { ActionRow, GroupTitle, Timeline, type Step } from "@/components/records/record-ui"
import { api } from "@/components/merchants/merchant-lib"
import { usePermissions } from "@/lib/permissions"
import { formatCurrency } from "@/utils/currency"
import { formatTimestamp, getGatewayFlags, getStatusBadge, officeTotalToPaidSendAmount, useTimerText, useTransaction } from "@/components/transactions/transaction-lib"
import { payout, rateText, transactionSteps } from "@/components/transactions/transaction-summary"
import { TransactionDetails } from "@/components/transactions/transaction-details"
import { TransactionActions } from "@/components/transactions/transaction-actions"

interface AuditEntry { id: string; action: string; created_at: string; actor_name?: string | null; actor_email?: string | null; details?: { from?: string; to?: string } | null }

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-2xl border bg-card p-4">
      <p className="text-[13px] font-medium text-muted-foreground">{label}</p>
      <p className="break-words text-2xl font-bold tabular-nums">{value}</p>
    </div>
  )
}

/** The OfficeTransfer card: money, what happened, who it is from and to, and what can be done. */
export default function TransactionPage() {
  const params = useParams<{ id: string }>()
  const id = decodeURIComponent(String(params.id))
  const { transaction: t, loading, reload, data } = useTransaction(id)
  const { can } = usePermissions()
  const canAudit = can("audit.read")
  const timer = useTimerText(t)
  const [events, setEvents] = useState<AuditEntry[]>([])

  useEffect(() => {
    if (!canAudit || !t || t.type === "referral_payout") return
    void api<{ entries: AuditEntry[] }>(`/api/admin/audit?entity_type=transaction&entity_id=${encodeURIComponent(t.transaction_id)}&limit=50`).then((r) => {
      if (r.ok) setEvents([...(r.data.entries || [])].reverse())
    })
  }, [canAudit, t?.transaction_id, t?.status]) // eslint-disable-line react-hooks/exhaustive-deps

  const back = (
    <Button asChild variant="outline">
      <Link href="/transactions">
        <ArrowLeft aria-hidden />
        All transactions
      </Link>
    </Button>
  )

  if (!t) {
    return (
      <OfficeDashboardLayout>
        <div className="space-y-4">
          <PageHeader title="Transaction" actions={back} />
          {loading ? (
            <div aria-busy="true" aria-label="Loading the transaction" className="space-y-4">
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-72 rounded-2xl" />
            </div>
          ) : (
            <Panel><EmptyState icon={Receipt} title="Transaction not found" hint={`Nothing has the reference ${id}.`} /></Panel>
          )}
        </div>
      </OfficeDashboardLayout>
    )
  }

  const flags = getGatewayFlags(t)
  const late = timer?.startsWith("Delayed") ? timer : null
  const red = flags.some((f) => f.red)
  const customer = `${t.user?.first_name ?? ""} ${t.user?.last_name ?? ""}`.trim() || t.user?.email || "Customer"
  const kyc: string | undefined = data?.users?.find((u: { id: string }) => u.id === t.user_id)?.kyc_status
  const kycText = kyc === "approved" ? "Verified" : kyc === "rejected" ? "Rejected" : kyc === "under_review" || kyc === "in_review" ? "In review" : kyc ? "Not verified" : undefined
  const recipient = t.recipient
  const recipientLine = [recipient?.bank_name, recipient?.account_number || recipient?.iban ? `···${(recipient.account_number || recipient.iban)!.slice(-4)}` : null, recipient?.currency].filter(Boolean).join(" · ")

  // recorded status changes (audit log) sit between the start and where it stands now
  const derived = transactionSteps(t)
  const recorded: Step[] = events.map((e) => ({
    title: e.details?.from && e.details?.to ? `Status changed: ${e.details.from} → ${e.details.to}` : e.action.replace(/^transaction\./, "").replace(/_/g, " "),
    meta: [e.actor_name || e.actor_email, formatTimestamp(e.created_at)].filter(Boolean).join(" · "),
    state: "done",
  }))
  const steps = [derived[0]!, ...recorded, ...derived.slice(1)]

  return (
    <OfficeDashboardLayout>
      <div className="space-y-4">
        <PageHeader
          title={<span className="break-all">{t.transaction_id}</span>}
          actions={
            <>
              {getStatusBadge(t.status)}
              {back}
            </>
          }
        />

        {flags.length || timer ? (
          <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl px-4 py-3 text-sm font-semibold ${red ? "bg-destructive-surface text-destructive-text" : flags.length || late ? "bg-warning-surface text-warning-text" : "bg-muted text-foreground"}`}>
            {red ? <AlertCircle className="size-4" aria-hidden /> : <Clock className="size-4" aria-hidden />}
            <span>{[...flags.map((f) => f.text), timer].filter(Boolean).join(" · ")}</span>
          </p>
        ) : null}

        <Split>
          <div className="flex min-w-0 flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Tile label="Pay in" value={formatCurrency(officeTotalToPaidSendAmount(t), t.send_currency || "")} />
              <Tile label={t.type === "hub" ? "Order" : "Payout"} value={payout(t)} />
              {t.type === "send" ? <Tile label="Fee" value={formatCurrency(Number(t.fee_amount) || 0, t.send_currency || "")} /> : <Tile label="Rate" value={rateText(t)} />}
            </div>
            <Panel title="Provider events">
              <Timeline steps={steps} />
            </Panel>
            <Panel title="Details">
              <TransactionDetails transaction={t} onSaved={() => void reload()} />
            </Panel>
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <div className="space-y-1.5">
              <GroupTitle>Customer</GroupTitle>
              <div className="divide-y rounded-2xl border bg-card px-4">
                {t.user_id && can("users.read") ? (
                  <ActionRow label={customer} meta={t.user?.email} href={`/users?user=${t.user_id}`} />
                ) : (
                  <p className="py-3 text-[15px] font-semibold">{customer}<span className="block text-[13px] font-normal text-muted-foreground">{t.user?.email}</span></p>
                )}
                {kycText && can("users.read") ? <ActionRow icon={ShieldCheck} label="KYC" meta={kycText} href="/compliance" /> : null}
              </div>
            </div>
            {recipient?.full_name ? (
              <div className="space-y-1.5">
                <GroupTitle>Recipient</GroupTitle>
                <div className="rounded-2xl border bg-card px-4 py-3">
                  <p className="text-[15px] font-semibold">{recipient.full_name}</p>
                  <p className="text-[13px] text-muted-foreground">{recipientLine}</p>
                </div>
              </div>
            ) : null}
            <Panel title="Decision">
              <p className="text-[13px] text-muted-foreground">Update status</p>
              <TransactionActions transaction={t} onChanged={() => void reload()} />
            </Panel>
          </div>
        </Split>
      </div>
    </OfficeDashboardLayout>
  )
}
