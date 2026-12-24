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
import { InternalNotes } from "@/components/office/internal-notes"
import { HoldHistory, HoldNotice, OnHoldBadge } from "@/components/transactions/transaction-hold"
import { useTransferHolds } from "@/lib/transfer-holds"
import { t } from "@/lib/i18n"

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
  const { transaction: tx, loading, reload, data } = useTransaction(id)
  const { can } = usePermissions()
  const canAudit = can("audit.read")
  const timer = useTimerText(tx)
  const holds = useTransferHolds(id)
  const hold = holds.open(id)
  const [events, setEvents] = useState<AuditEntry[]>([])

  useEffect(() => {
    if (!canAudit || !tx || tx.type === "referral_payout") return
    void api<{ entries: AuditEntry[] }>(`/api/admin/audit?entity_type=transaction&entity_id=${encodeURIComponent(tx.transaction_id)}&limit=50`).then((r) => {
      if (r.ok) setEvents([...(r.data.entries || [])].reverse())
    })
  }, [canAudit, tx?.transaction_id, tx?.status, hold?.held_at]) // eslint-disable-line react-hooks/exhaustive-deps

  const back = (
    <Button asChild variant="outline">
      <Link href="/transactions">
        <ArrowLeft aria-hidden />
        {t("All transactions")}
      </Link>
    </Button>
  )

  if (!tx) {
    return (
      <OfficeDashboardLayout>
        <div className="space-y-4">
          <PageHeader title={t("Transaction")} actions={back} />
          {loading ? (
            <div aria-busy="true" aria-label={t("Loading the transaction")} className="space-y-4">
              <Skeleton className="h-24 rounded-2xl" />
              <Skeleton className="h-72 rounded-2xl" />
            </div>
          ) : (
            <Panel><EmptyState icon={Receipt} title={t("Transaction not found")} hint={t("Nothing has the reference {id}.", { id })} /></Panel>
          )}
        </div>
      </OfficeDashboardLayout>
    )
  }

  const flags = getGatewayFlags(tx)
  const late = timer?.startsWith(t("Delayed {time}", { time: "" })) ? timer : null
  const red = flags.some((f) => f.red)
  const customer = `${tx.user?.first_name ?? ""} ${tx.user?.last_name ?? ""}`.trim() || tx.user?.email || t("Customer")
  const kyc: string | undefined = data?.users?.find((u: { id: string }) => u.id === tx.user_id)?.kyc_status
  const kycText = kyc === "approved" ? t("Verified") : kyc === "rejected" ? t("Rejected") : kyc === "under_review" || kyc === "in_review" ? t("In review") : kyc ? t("Not verified") : undefined
  const recipient = tx.recipient
  const recipientLine = [recipient?.bank_name, recipient?.account_number || recipient?.iban ? `···${(recipient.account_number || recipient.iban)!.slice(-4)}` : null, recipient?.currency].filter(Boolean).join(" · ")

  // recorded status changes (audit log) sit between the start and where it stands now
  const derived = transactionSteps(tx)
  const recorded: Step[] = events.map((e) => ({
    title: e.action === "transaction.held" ? t("Put on hold") : e.action === "transaction.hold_released" ? t("Hold released") : e.details?.from && e.details?.to ? t("Status changed: {from} → {to}", { from: t(`${e.details.from}##raw`), to: t(`${e.details.to}##raw`) }) : e.action.replace(/^transaction\./, "").replace(/_/g, " "),
    meta: [e.actor_name || e.actor_email, formatTimestamp(e.created_at)].filter(Boolean).join(" · "),
    state: "done",
  }))
  const steps = [derived[0]!, ...recorded, ...derived.slice(1)]

  return (
    <OfficeDashboardLayout>
      <div className="space-y-4">
        <PageHeader
          title={<span className="break-all">{tx.transaction_id}</span>}
          actions={
            <>
              {getStatusBadge(tx.status)}
              {hold ? <OnHoldBadge /> : null}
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

        {hold ? <HoldNotice hold={hold} /> : null}

        <Split>
          <div className="flex min-w-0 flex-col gap-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <Tile label={t("Pay in")} value={formatCurrency(officeTotalToPaidSendAmount(tx), tx.send_currency || "")} />
              <Tile label={tx.type === "hub" ? t("Order") : t("Payout")} value={payout(tx)} />
              {tx.type === "send" ? <Tile label={t("Fee")} value={formatCurrency(Number(tx.fee_amount) || 0, tx.send_currency || "")} /> : <Tile label={t("Rate")} value={rateText(tx)} />}
            </div>
            <Panel title={t("Provider events")}>
              <Timeline steps={steps} />
            </Panel>
            <Panel title={t("Details")}>
              <TransactionDetails transaction={tx} onSaved={() => void reload()} />
            </Panel>
          </div>

          <div className="flex min-w-0 flex-col gap-4">
            <div className="space-y-1.5">
              <GroupTitle>{t("Customer")}</GroupTitle>
              <div className="divide-y rounded-2xl border bg-card px-4">
                {tx.user_id && can("users.read") ? (
                  <ActionRow label={customer} meta={tx.user?.email} href={`/users?user=${tx.user_id}`} />
                ) : (
                  <p className="py-3 text-[15px] font-semibold">{customer}<span className="block text-[13px] font-normal text-muted-foreground">{tx.user?.email}</span></p>
                )}
                {kycText && can("users.read") ? <ActionRow icon={ShieldCheck} label={t("KYC")} meta={kycText} href="/compliance" /> : null}
              </div>
            </div>
            {recipient?.full_name ? (
              <div className="space-y-1.5">
                <GroupTitle>{t("Recipient")}</GroupTitle>
                <div className="rounded-2xl border bg-card px-4 py-3">
                  <p className="text-[15px] font-semibold">{recipient.full_name}</p>
                  <p className="text-[13px] text-muted-foreground">{recipientLine}</p>
                </div>
              </div>
            ) : null}
            <Panel title={t("Decision")}>
              <p className="text-[13px] text-muted-foreground">{t("Update status")}</p>
              <TransactionActions transaction={tx} onChanged={() => void reload()} />
              <HoldHistory holds={holds.holds} />
              <InternalNotes entityType="transaction" entityId={tx.transaction_id} canWrite={can("transactions.manage")} />
            </Panel>
          </div>
        </Split>
      </div>
    </OfficeDashboardLayout>
  )
}
