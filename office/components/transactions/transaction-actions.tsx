"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { officeDataStore } from "@/lib/office-data-store"
import { officeFetch } from "@/lib/api-client"
import { usePermissions } from "@/lib/permissions"
import { type CombinedTransaction, canMove } from "@/components/transactions/transaction-lib"
import { HoldButton } from "@/components/transactions/transaction-hold"
import { useTransferHolds } from "@/lib/transfer-holds"
import { t } from "@/lib/i18n"

/** The status changes, retry and refund for one record. Every change is audited by the server. */
export function TransactionActions({ transaction, onChanged }: { transaction: CombinedTransaction; onChanged: () => void }) {
  const perms = usePermissions()
  const holds = useTransferHolds(transaction.transaction_id)
  const held = !!holds.open(transaction.transaction_id)
  const canHold = holds.available && transaction.type === "send" && perms.can("transactions.manage") && (held || transaction.status === "pending" || transaction.status === "processing")
  const [reasonAction, setReasonAction] = useState<{ kind: "retry" | "refund"; id: string } | null>(null)
  const [reasonText, setReasonText] = useState("")
  const [reasonBusy, setReasonBusy] = useState(false)
  const [reasonError, setReasonError] = useState("")
  const [error, setError] = useState("")

  const submitReason = async () => {
    if (!reasonAction) return
    setReasonBusy(true)
    setReasonError("")
    try {
      const res = await officeFetch(`/api/admin/transactions/${reasonAction.id}/${reasonAction.kind}`, { method: "POST", body: JSON.stringify({ reason: reasonText }) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) return setReasonError(j?.error === "REASON_REQUIRED" ? t("Write a reason.") : j?.error === "FORBIDDEN" ? t("Your role cannot do this.") : j?.error === "INVALID_TRANSITION" ? t("This transaction is not in a state that allows it.") : t("Could not save. Try again."))
      setReasonAction(null)
      setReasonText("")
      await officeDataStore.refreshAllData()
      onChanged()
    } finally {
      setReasonBusy(false)
    }
  }

  const handleStatusUpdate = async (transactionId: string, newStatus: string) => {
    setError("")
    try {
      await officeDataStore.updateTransactionStatus(transactionId, newStatus)
      onChanged()
    } catch (err) {
      console.error("Error updating transaction status:", err)
      setError(err instanceof Error ? err.message : t("Could not update the status. Try again."))
    }
  }

  /** Referral payouts: complete/cancel via web admin APIs (URLs joined without `//` in `officeFetch`). */
  const handleReferralPayoutStatusUpdate = async (tx: CombinedTransaction, newStatus: "completed" | "cancelled") => {
    const payoutId = tx.payout_request_id
    if (!payoutId || !tx.transaction_id) return
    try {
      if (newStatus === "completed") {
        const res = await officeFetch(`/api/admin/referral-payouts/${payoutId}/complete`, { method: "POST" })
        if (!res.ok) return
      } else {
        const res = await officeFetch(`/api/admin/referral-payouts/${payoutId}/cancel`, { method: "POST" })
        if (!res.ok) return
      }
      await officeDataStore.refreshAllData()
      onChanged()
    } catch (e) {
      console.error("Error updating referral payout status:", e)
    }
  }

  const isHubTransaction = (tx: CombinedTransaction) => tx.type === "hub"

  return (
    <>
      {error ? <p className="text-sm text-destructive-text" role="alert">{error}</p> : null}
      {transaction.type === "referral_payout" ? (
        <div className="grid gap-2 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              void handleReferralPayoutStatusUpdate(transaction, "cancelled")
            }
            disabled={!canMove(transaction.status, "cancelled")}
            className="text-muted-foreground hover:text-foreground"
          >
            {t("Cancel Transfer")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              void handleReferralPayoutStatusUpdate(transaction, "completed")
            }
            disabled={transaction.status === "completed"}
            className="text-success-text hover:text-success-text"
          >
            {t("Transfer Complete")}
          </Button>
        </div>
      ) : (
        <div className="grid gap-2 sm:grid-cols-2">
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              handleStatusUpdate(transaction.transaction_id, "processing")
            }
            disabled={!canMove(transaction.status, "processing")}
          >
            {t("Payment Received")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              handleStatusUpdate(transaction.transaction_id, "completed")
            }
            disabled={held || !canMove(transaction.status, "completed")}
            className="text-success-text hover:text-success-text"
          >
            {isHubTransaction(transaction) ? t("Transaction Complete") : t("Transfer Complete")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleStatusUpdate(transaction.transaction_id, "failed")}
            disabled={!canMove(transaction.status, "failed")}
            className="text-destructive-text hover:text-destructive-text"
          >
            {t("Mark Failed")}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              handleStatusUpdate(transaction.transaction_id, "cancelled")
            }
            disabled={transaction.status === "cancelled"}
            className="text-muted-foreground hover:text-foreground"
          >
            {isHubTransaction(transaction) ? t("Cancel Transaction") : t("Cancel Transfer")}
          </Button>
          {canHold ? <HoldButton transactionId={transaction.transaction_id} held={held} /> : null}
          {perms.can("transactions.manage") && transaction.status === "failed" ? (
            <Button type="button" variant="outline" onClick={() => setReasonAction({ kind: "retry", id: transaction.transaction_id })}>
              {t("Retry")}
            </Button>
          ) : null}
          {perms.can("finance.manage") && ["processing", "completed", "failed"].includes(transaction.status) ? (
            <Button type="button" variant="outline" className="text-destructive-text hover:text-destructive-text" onClick={() => setReasonAction({ kind: "refund", id: transaction.transaction_id })}>
              {t("Refund")}
            </Button>
          ) : null}
        </div>
      )}
  <Dialog open={!!reasonAction} onOpenChange={(o) => { if (!o) { setReasonAction(null); setReasonText(""); setReasonError("") } }}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{reasonAction?.kind === "refund" ? t("Refund this transaction") : t("Retry this transaction")}</DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {reasonAction?.kind === "refund"
            ? t("This records the refund and takes back any referral reward. Send the money back through the payment provider as well.")
            : t("This puts the failed transaction back to processing.")}
        </p>
        <div className="space-y-1.5">
          <label htmlFor="tx-reason" className="block text-sm font-medium">{t("Reason")}</label>
          <Textarea id="tx-reason" value={reasonText} onChange={(e) => setReasonText(e.target.value)} placeholder={t("Required, kept in the audit log")} rows={3} />
          {reasonError ? <p className="text-sm text-destructive-text" role="alert">{reasonError}</p> : null}
        </div>
      </div>
      <DialogFooter className="gap-2">
        <Button variant="outline" onClick={() => { setReasonAction(null); setReasonText(""); setReasonError("") }} disabled={reasonBusy}>{t("Cancel")}</Button>
        <Button variant={reasonAction?.kind === "refund" ? "destructive" : "default"} disabled={reasonBusy || !reasonText.trim()} onClick={() => void submitReason()}>
          {reasonAction?.kind === "refund" ? t("Record refund") : t("Retry")}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
    </>
  )
}
