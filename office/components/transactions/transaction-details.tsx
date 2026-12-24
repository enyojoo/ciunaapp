"use client"

import { useState } from "react"
import { CheckCircle, Eye } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { formatCurrency, roundMoney } from "@/utils/currency"
import { getAccountTypeConfigFromCurrency, formatFieldValue } from "@/lib/currency-account-types"
import { officeDataStore } from "@/lib/office-data-store"
import { officeFetch } from "@/lib/api-client"
import { cn } from "@/lib/utils"
import { type CombinedTransaction, officeServiceBadgeClass, officeServiceBadgeLabel } from "@/components/transactions/transaction-lib"
import { t } from "@/lib/i18n"

/** Everything known about one record beyond the money tiles: the order, the recipient, the provider and the receipt. */
export function TransactionDetails({ transaction, onSaved }: { transaction: CombinedTransaction; onSaved: () => void }) {
const getHubComment = (tx: CombinedTransaction): string => {
  const formAnswers = (tx.hub_snapshot as { formAnswers?: Record<string, unknown> } | null)?.formAnswers
  const comment = formAnswers && typeof formAnswers.comment === "string" ? formAnswers.comment.trim() : ""
  return comment
}

/** Hub fee on the order amount in receive currency (matches web checkout Order summary). */
const getHubFeeReceiveAmount = (tx: CombinedTransaction): number => {
  const snap = tx.hub_snapshot as
    | {
        fundedAmount?: number
        feePercent?: number | null
      }
    | null
    | undefined
  const productPrice =
    snap?.fundedAmount != null && Number.isFinite(Number(snap.fundedAmount))
      ? Number(snap.fundedAmount)
      : Number(tx.receive_amount) || 0
  const pct = snap?.feePercent != null && Number.isFinite(Number(snap.feePercent)) ? Number(snap.feePercent) : null
  if (pct != null && pct > 0 && productPrice > 0) {
    return roundMoney((productPrice * pct) / 100)
  }
  const rate = Number(tx.exchange_rate) || 0
  const hubSend = Number(tx.hub_fee_amount) || 0
  if (rate > 0 && hubSend > 0) return roundMoney(hubSend * rate)
  return 0
}

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
    {transaction.type === "referral_payout" ? (
        <div className="sm:col-span-2 rounded-xl border border-primary-border bg-primary-tint p-4 space-y-2">
          <Badge className={cn(officeServiceBadgeClass(transaction))}>
            {officeServiceBadgeLabel(transaction)}
          </Badge>
          <p className="text-sm">
            <span className="font-medium">{t("Withdrawal:")} </span>
            {formatCurrency(
              transaction.send_amount || 0,
              transaction.send_currency || "",
            )}
          </p>
          {transaction.receive_currency != null &&
            transaction.receive_amount != null && (
              <p className="text-sm">
                <span className="font-medium">{t("Recipient receives:")} </span>
                {formatCurrency(
                  transaction.receive_amount,
                  transaction.receive_currency,
                )}
              </p>
            )}
          <p className="text-sm">
            <span className="font-medium">{t("Recipient:")} </span>
            {transaction.recipient?.full_name} ({transaction.recipient?.bank_name})
          </p>
        </div>
    ) : transaction.type === "hub" ? (
        <div className="sm:col-span-2 rounded-xl border border-warning/30 bg-warning-surface p-4 space-y-4">
          <Badge className={cn(officeServiceBadgeClass(transaction))}>
            {officeServiceBadgeLabel(transaction)}
          </Badge>
          {(() => {
            const snap = transaction.hub_snapshot as
              | {
                  productTitle?: string
                  fundedAmount?: number
                  fundedCurrency?: string
                  items?: { title: string; quantity: number; unitPrice: number; lineTotal: number }[]
                }
              | null | undefined
            const receiveCur =
              String(snap?.fundedCurrency || transaction.receive_currency || "") || "—"
            const productPrice =
              snap?.fundedAmount != null && Number.isFinite(Number(snap.fundedAmount))
                ? Number(snap.fundedAmount)
                : Number(transaction.receive_amount) || 0
            const hubFeeRecv = getHubFeeReceiveAmount(transaction)
            const subtotalRecv = roundMoney(productPrice + hubFeeRecv)
            const corridorFee = Number(transaction.fee_amount) || 0
            const rate = Number(transaction.exchange_rate)
            const sendCur = String(transaction.send_currency || "") || "—"
            const items = Array.isArray(snap?.items) ? snap.items : null
            return (
              <div className="space-y-2 text-sm">
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <span className="min-w-0 text-muted-foreground">{items ? t("Order") : t("Product")}</span>
                  <span className="text-right font-semibold text-foreground break-words max-w-[60%]">
                    {typeof snap?.productTitle === "string" ? snap.productTitle : "—"}
                  </span>
                </div>
                {items ? (
                  <div className="space-y-1 rounded-md bg-card/70 p-2">
                    {items.map((item, idx) => (
                      <div key={idx} className="flex min-w-0 items-start justify-between gap-2 text-xs">
                        <span className="min-w-0 break-words text-muted-foreground">
                          {item.quantity} × {item.title}
                        </span>
                        <span className="shrink-0 text-right font-medium tabular-nums text-foreground">
                          {formatCurrency(item.lineTotal, receiveCur)}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : null}
                {transaction.payment_provider === "yookassa" ? (
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <span className="min-w-0 text-muted-foreground">{t("Payment method")}</span>
                    <span className="text-right font-semibold text-foreground">{t("Paid online")}</span>
                  </div>
                ) : null}
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <span className="min-w-0 text-muted-foreground">{t("Product price")}</span>
                  <span className="shrink-0 text-right font-semibold tabular-nums">
                    {formatCurrency(productPrice, receiveCur)}
                  </span>
                </div>
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <span className="min-w-0 text-muted-foreground">{t("Hub fee")}</span>
                  <span
                    className={`shrink-0 text-right font-semibold tabular-nums ${hubFeeRecv === 0 ? "text-success-text" : "text-foreground"}`}
                  >
                    {hubFeeRecv === 0 ? t("Free") : formatCurrency(hubFeeRecv, receiveCur)}
                  </span>
                </div>
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <span className="min-w-0 text-muted-foreground">{t("Exchange fee")}</span>
                  <span
                    className={`shrink-0 text-right font-semibold tabular-nums ${corridorFee === 0 ? "text-success-text" : "text-foreground"}`}
                  >
                    {corridorFee === 0
                      ? t("Free")
                      : formatCurrency(corridorFee, sendCur)}
                  </span>
                </div>
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <span className="min-w-0 text-muted-foreground">{t("Subtotal")}</span>
                  <span className="shrink-0 text-right font-semibold tabular-nums text-foreground">
                    {formatCurrency(subtotalRecv, receiveCur)}
                  </span>
                </div>
                <div className="flex min-w-0 items-start justify-between gap-2">
                  <span className="min-w-0 text-muted-foreground">{t("Exchange rate")}</span>
                  <span className="shrink-0 text-right text-sm tabular-nums">
                    {Number.isFinite(rate) && rate > 0
                      ? `1 ${sendCur} = ${rate.toFixed(2)} ${receiveCur}`
                      : "—"}
                  </span>
                </div>
                <div className="flex min-w-0 items-start justify-between gap-2 border-t border-warning/80 pt-2">
                  <span className="min-w-0 text-muted-foreground">{t("Total paid")}</span>
                  <span className="shrink-0 text-right font-semibold tabular-nums">
                    {formatCurrency(
                      Number(transaction.total_amount) || 0,
                      sendCur,
                    )}
                  </span>
                </div>
              </div>
            )
          })()}
          <div className="space-y-1 pt-2 border-t border-warning/60">
            <p className="text-sm font-medium text-foreground">{t("Fulfillment")}</p>
            <p className="text-sm text-foreground">
              <span className="font-medium">{t("Name:")} </span>
              {String((transaction.hub_snapshot as { contactName?: string })?.contactName || "—")}
            </p>
            <p className="text-sm text-foreground">
              <span className="font-medium">{t("Phone:")} </span>
              {String((transaction.hub_snapshot as { contactPhone?: string })?.contactPhone || "—")}
            </p>
            {(transaction.hub_snapshot as { deliveryAddressLine?: string })?.deliveryAddressLine ? (
              <p className="text-sm text-foreground">
                <span className="font-medium">{t("Address:")} </span>
                {(transaction.hub_snapshot as { deliveryAddressLine: string }).deliveryAddressLine}
              </p>
            ) : null}
            {getHubComment(transaction) ? (
              <p className="text-sm text-foreground">
                <span className="font-medium">{t("Comment:")} </span>
                {getHubComment(transaction)}
              </p>
            ) : null}
          </div>
        </div>
    ) : transaction.type === "send" ? (
      <>
        <div>
          <p className="text-xs font-medium text-muted-foreground">{t("Send Amount")}</p>
          <p className="font-medium">
            {formatCurrency(
              transaction.send_amount || 0,
              transaction.send_currency || "",
            )}
          </p>
        </div>
        <div>
          <p className="text-xs font-medium text-muted-foreground">{t("Receive Amount")}</p>
          <p className="font-medium">
            {formatCurrency(
              transaction.receive_amount || 0,
              transaction.receive_currency || "",
            )}
          </p>
        </div>
        {transaction.fulfillment_type === "cash_hand" ? (
          <div>
            <p className="text-xs font-medium text-muted-foreground">{t("Cash at location")}</p>
            <div className="text-sm text-foreground space-y-1 mt-1">
              <p>
                <span className="text-muted-foreground">{t("Address:")} </span>
                {transaction.delivery_address_line?.trim() || "—"}
              </p>
              <p>
                <span className="text-muted-foreground">{t("Phone:")} </span>
                {transaction.delivery_phone?.trim() || "—"}
              </p>
              <p>
                <span className="text-muted-foreground">{t("Logistics fee:")} </span>
                <span className="font-medium text-foreground">
                  {formatCurrency(
                    transaction.logistics_fee_amount ?? 0,
                    transaction.send_currency || "",
                  )}
                </span>
              </p>
            </div>
          </div>
        ) : (
          <div>
            <p className="text-xs font-medium text-muted-foreground">{t("Recipient")}</p>
            <p>{transaction.recipient?.full_name}</p>
            {(() => {
              const recipient = transaction.recipient as any
              if (!recipient) return null

              const recipientCurrency = recipient.currency || transaction.receive_currency
              const accountConfig = recipientCurrency
                ? getAccountTypeConfigFromCurrency(recipientCurrency)
                : null
              const accountType = accountConfig?.accountType

              return (
                <div className="text-sm text-muted-foreground space-y-1">
                  {accountType === "us" && recipient.routing_number && (
                    <p className="font-mono text-xs">
                      {t("Routing:")} {formatFieldValue(accountType, "routing_number", recipient.routing_number)}
                    </p>
                  )}
                  {accountType === "uk" && recipient.sort_code && (
                    <p className="font-mono text-xs">
                      {t("Sort Code:")} {formatFieldValue(accountType, "sort_code", recipient.sort_code)}
                    </p>
                  )}
                  {recipient.account_number && (
                    <p className="font-mono text-xs">
                      {t(accountConfig?.fieldLabels.account_number || "Account Number")}: {recipient.account_number}
                    </p>
                  )}
                  {recipient.iban && (
                    <p className="font-mono text-xs">
                      IBAN: {formatFieldValue(accountType || "generic", "iban", recipient.iban)}
                    </p>
                  )}
                  {recipient.swift_bic && (
                    <p className="font-mono text-xs">SWIFT/BIC: {recipient.swift_bic}</p>
                  )}
                  <p>{recipient.bank_name}</p>
                  {accountType === "us" && (
                    <>
                      {recipient.transfer_type && (
                        <p className="text-xs">
                          {t("Transfer Type:")} <span className="font-medium">{recipient.transfer_type}</span>
                        </p>
                      )}
                      {recipient.checking_or_savings && (
                        <p className="text-xs">
                          {t("Account Type:")} <span className="font-medium capitalize">{t(`${recipient.checking_or_savings}##raw`)}</span>
                        </p>
                      )}
                      {recipient.address_line1 && (
                        <p className="text-xs">
                          {t("Address:")} {recipient.address_line1}
                          {recipient.address_line2 && `, ${recipient.address_line2}`}
                        </p>
                      )}
                      {(recipient.city || recipient.state || recipient.postal_code) && (
                        <p className="text-xs">
                          {[recipient.city, recipient.state, recipient.postal_code].filter(Boolean).join(", ")}
                        </p>
                      )}
                    </>
                  )}
                </div>
              )
            })()}
          </div>
        )}
        <div>
          <p className="text-xs font-medium text-muted-foreground">{t("Exchange Rate")}</p>
          <p className="font-medium">
            1 {transaction.send_currency} = {transaction.exchange_rate}{" "}
            {transaction.receive_currency}
          </p>
        </div>
      </>
    ) : null}
  </div>

    {transaction.type === "send" && transaction.payment_provider === "bitbanker" ? (
      <div className="rounded-lg border border-primary-border bg-primary-tint p-4 space-y-2">
        <p className="text-sm font-medium text-foreground">{t("Bitbanker SBP")}</p>
        <p className="text-sm text-foreground">
          {t("Invoice ID:")}{" "}
          <span className="font-mono text-xs">
            {transaction.gateway_payment_id || "—"}
          </span>
        </p>
        {transaction.payment_processing_fee != null ? (
          <p className="text-sm text-foreground">
            {t("Payment processing fee:")}{" "}
            {formatCurrency(
              Number(transaction.payment_processing_fee) || 0,
              transaction.send_currency || "RUB",
            )}
          </p>
        ) : null}
        {transaction.bitbanker_conversion_snapshot ? (
          <pre className="text-xs bg-card/80 rounded p-2 overflow-x-auto max-h-32">
            {JSON.stringify(transaction.bitbanker_conversion_snapshot, null, 2)}
          </pre>
        ) : null}
        <BitbankerSettlementForm key={transaction.transaction_id} transaction={transaction} onSaved={onSaved} />
      </div>
    ) : null}

    {transaction.type === "send" && (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{t("Receipt")}</p>
      {transaction.receipt_url ? (
        <div className="mt-1">
          <div className="flex items-center gap-2 p-2 bg-paper rounded-lg">
            <div className="w-8 h-8 bg-success-surface rounded-lg flex items-center justify-center">
              <CheckCircle className="h-4 w-4 text-success-text" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-medium text-foreground">
                {transaction.receipt_filename || t("Receipt")}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={async () => {
                const receiptUrl = transaction.receipt_url!
                // Check if it's a file path (starts with "receipts/") or a public URL
                const isPath = receiptUrl.startsWith("receipts/")
                
                if (isPath) {
                  try {
                    const response = await officeFetch(`/api/admin/receipts/documents?path=${encodeURIComponent(receiptUrl)}`)
                    
                    if (response.ok) {
                      const data = await response.json()
                      if (data.url) {
                        window.open(data.url, "_blank")
                      } else {
                        alert(t("Failed to access receipt: No URL returned from server."))
                      }
                    } else {
                      const errorData = await response.json().catch(() => ({ error: t("Unknown error") }))
                      alert(t("Failed to access receipt: {reason}", { reason: errorData.error || response.statusText || t("Please try again.") }))
                    }
                  } catch (error: any) {
                    console.error("Error fetching signed URL:", error)
                    alert(t("Failed to access receipt: {reason}", { reason: error.message || t("Please try again.") }))
                  }
                } else {
                  // Public URL - open directly (backward compatibility)
                  window.open(receiptUrl, "_blank")
                }
              }}
            >
              <Eye className="h-4 w-4 mr-1" />
              {t("View")}
            </Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground mt-1">{t("No receipt uploaded")}</p>
      )}
    </div>
    )}
    </div>
  )
}

function BitbankerSettlementForm({ transaction, onSaved }: { transaction: CombinedTransaction; onSaved: () => void }) {
  const meta = (transaction.settlement_metadata || {}) as Record<string, string | null>
  const [trc20TxHash, setTrc20TxHash] = useState(String(meta.trc20_tx_hash || ""))
  const [payoutReference, setPayoutReference] = useState(String(meta.payout_reference || ""))
  const [notes, setNotes] = useState(String(meta.notes || ""))
  const [saving, setSaving] = useState(false)

  const save = async () => {
    setSaving(true)
    try {
      await officeDataStore.saveTransactionSettlement(transaction.transaction_id, {
        trc20TxHash,
        payoutReference,
        notes,
      })
      onSaved()
    } catch (e) {
      console.error(e)
      alert(t("Failed to save settlement metadata"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-2 border-t border-primary-border pt-3 mt-2">
      <p className="text-xs font-medium text-foreground uppercase tracking-wide">{t("Settlement (TRC20 / payout)")}</p>
      <div className="space-y-1">
        <label htmlFor="stl-hash" className="block text-xs text-muted-foreground">{t("TRC20 transaction hash")}</label>
        <Input id="stl-hash" value={trc20TxHash} onChange={(e) => setTrc20TxHash(e.target.value)} className="font-mono text-sm" />
      </div>
      <div className="space-y-1">
        <label htmlFor="stl-ref" className="block text-xs text-muted-foreground">{t("Recipient payout reference")}</label>
        <Input id="stl-ref" value={payoutReference} onChange={(e) => setPayoutReference(e.target.value)} className="text-sm" />
      </div>
      <div className="space-y-1">
        <label htmlFor="stl-notes" className="block text-xs text-muted-foreground">{t("Internal notes")}</label>
        <Input id="stl-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="text-sm" />
      </div>
      <Button type="button" onClick={() => void save()} disabled={saving}>
        {saving ? t("Saving…") : t("Save settlement")}
      </Button>
    </div>
  )
}
