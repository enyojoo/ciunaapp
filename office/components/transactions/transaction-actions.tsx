"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { officeDataStore } from "@/lib/office-data-store"
import { officeFetch } from "@/lib/api-client"
import { usePermissions } from "@/lib/permissions"
import { type CombinedTransaction, canMove } from "@/components/transactions/transaction-lib"

/** The status changes, retry and refund for one record. Every change is audited by the server. */
export function TransactionActions({ transaction, onChanged }: { transaction: CombinedTransaction; onChanged: () => void }) {
  const perms = usePermissions()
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
      if (!res.ok) return setReasonError(j?.error === "REASON_REQUIRED" ? "Write a reason." : j?.error === "FORBIDDEN" ? "Your role cannot do this." : j?.error === "INVALID_TRANSITION" ? "This transaction is not in a state that allows it." : "Could not save. Try again.")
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
      setError(err instanceof Error ? err.message : "Could not update the status. Try again.")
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
            Cancel Transfer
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
            Transfer Complete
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
            Payment Received
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              handleStatusUpdate(transaction.transaction_id, "completed")
            }
            disabled={!canMove(transaction.status, "completed")}
            className="text-success-text hover:text-success-text"
          >
            {isHubTransaction(transaction) ? "Transaction Complete" : "Transfer Complete"}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => handleStatusUpdate(transaction.transaction_id, "failed")}
            disabled={!canMove(transaction.status, "failed")}
            className="text-destructive-text hover:text-destructive-text"
          >
            Mark Failed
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
            {isHubTransaction(transaction) ? "Cancel Transaction" : "Cancel Transfer"}
          </Button>
          {perms.can("transactions.manage") && transaction.status === "failed" ? (
            <Button type="button" variant="outline" onClick={() => setReasonAction({ kind: "retry", id: transaction.transaction_id })}>
              Retry
            </Button>
          ) : null}
          {perms.can("finance.manage") && ["processing", "completed", "failed"].includes(transaction.status) ? (
            <Button type="button" variant="outline" className="text-destructive-text hover:text-destructive-text" onClick={() => setReasonAction({ kind: "refund", id: transaction.transaction_id })}>
              Refund
            </Button>
          ) : null}
        </div>
      )}
  <Dialog open={!!reasonAction} onOpenChange={(o) => { if (!o) { setReasonAction(null); setReasonText(""); setReasonError("") } }}>
    <DialogContent>
      <DialogHeader>
        <DialogTitle>{reasonAction?.kind === "refund" ? "Refund this transaction" : "Retry this transaction"}</DialogTitle>
      </DialogHeader>
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {reasonAction?.kind === "refund"
            ? "This records the refund and takes back any referral reward. Send the money back through the payment provider as well."
            : "This puts the failed transaction back to processing."}
        </p>
        <div className="space-y-1.5">
          <label htmlFor="tx-reason" className="block text-sm font-medium">Reason</label>
          <Textarea id="tx-reason" value={reasonText} onChange={(e) => setReasonText(e.target.value)} placeholder="Required, kept in the audit log" rows={3} />
          {reasonError ? <p className="text-sm text-destructive-text" role="alert">{reasonError}</p> : null}
        </div>
      </div>
      <DialogFooter className="gap-2">
        <Button variant="outline" onClick={() => { setReasonAction(null); setReasonText(""); setReasonError("") }} disabled={reasonBusy}>Cancel</Button>
        <Button variant={reasonAction?.kind === "refund" ? "destructive" : "default"} disabled={reasonBusy || !reasonText.trim()} onClick={() => void submitReason()}>
          {reasonAction?.kind === "refund" ? "Record refund" : "Retry"}
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
    </>
  )
}
