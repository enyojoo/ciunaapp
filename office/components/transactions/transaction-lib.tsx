"use client"

import { useCallback, useEffect, useState } from "react"
import { AlertCircle, CheckCircle, Clock, XCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { useOfficeData } from "@/hooks/use-office-data"
import { supabase } from "@/lib/supabase"
import { roundMoney } from "@/utils/currency"
import { buildRateMap, convertWithRateMap } from "@/lib/referral-currency"
import {
  isReferralPayoutMirrorReference,
  resolveTransactionListLine,
  transactionLinePrimaryBadge,
} from "@ciuna/shared"

/**
 * Office only: exclude `transactions` mirror rows (`REFERRAL_PAYOUT:…`) so payouts are not
 * duplicated when we also list rows from `referral_payout_requests`.
 */
export function excludeReferralPayoutMirrorTransactions<T extends { reference?: string | null }>(rows: T[] | undefined) {
  return (rows || []).filter((tx) => !isReferralPayoutMirrorReference(tx.reference))
}

export interface CombinedTransaction {
  id: string
  transaction_id: string
  type: "send" | "hub" | "referral_payout"
  payout_request_id?: string
  status: string
  created_at: string
  user?: {
    first_name: string
    last_name: string
    email: string
  }
  user_id?: string
  send_amount?: number
  send_currency?: string
  receive_amount?: number
  receive_currency?: string
  recipient?: {
    full_name: string
    account_number: string
    bank_name: string
    routing_number?: string
    sort_code?: string
    iban?: string
    swift_bic?: string
    currency?: string
    address_line1?: string
    address_line2?: string
    city?: string
    state?: string
    postal_code?: string
    transfer_type?: "ACH" | "Wire"
    checking_or_savings?: "checking" | "savings"
  }
  receipt_url?: string
  receipt_filename?: string
  exchange_rate?: number
  updated_at?: string
  completed_at?: string
  fulfillment_type?: string | null
  delivery_address_line?: string | null
  delivery_phone?: string | null
  logistics_fee_amount?: number | null
  delivery_address_id?: string | null
  hub_snapshot?: Record<string, unknown> | null
  hub_fee_amount?: number | null
  hub_product_id?: string | null
  hub_product_category?: string | null
  fee_amount?: number | null
  total_amount?: number | null
  reference?: string | null
  transaction_source?: string | null
  payment_provider?: string | null
  gateway_payment_id?: string | null
  gateway_status?: string | null
  payment_processing_fee?: number | null
  bitbanker_conversion_snapshot?: Record<string, unknown> | null
  settlement_metadata?: Record<string, unknown> | null
}

/** Maps a raw send transaction from admin data into CombinedTransaction, preserving cash-delivery fields. */
export function mapSendTransaction(tx: any): CombinedTransaction {
  const rowType: CombinedTransaction["type"] =
    tx.type === "referral_payout" || isReferralPayoutMirrorReference(tx.reference)
      ? "referral_payout"
      : tx.transaction_source === "hub" || tx.type === "hub"
        ? "hub"
        : "send"
  const embedded = tx.delivery_address as { address_line?: string; phone?: string } | null | undefined
  const delivery_address_line = tx.delivery_address_line ?? embedded?.address_line ?? null
  const delivery_phone = tx.delivery_phone ?? embedded?.phone ?? null

  return {
    id: tx.id,
    transaction_id: tx.transaction_id || tx.id,
    type: rowType,
    status: tx.status,
    created_at: tx.created_at,
    updated_at: tx.updated_at,
    completed_at: tx.completed_at,
    user: tx.user,
    user_id: tx.user_id,
    send_amount: tx.send_amount,
    send_currency: tx.send_currency,
    receive_amount: tx.receive_amount,
    receive_currency: tx.receive_currency,
    recipient: tx.recipient,
    receipt_url: tx.receipt_url,
    receipt_filename: tx.receipt_filename,
    exchange_rate: tx.exchange_rate,
    fulfillment_type: tx.fulfillment_type ?? null,
    delivery_address_line,
    delivery_phone,
    logistics_fee_amount: tx.logistics_fee_amount ?? null,
    delivery_address_id: tx.delivery_address_id ?? null,
    hub_snapshot: tx.hub_snapshot ?? null,
    hub_fee_amount: tx.hub_fee_amount ?? null,
    hub_product_id: tx.hub_product_id ?? null,
    hub_product_category: tx.hub_product_category ?? null,
    payment_provider: tx.payment_provider ?? null,
    gateway_payment_id: tx.gateway_payment_id ?? null,
    gateway_status: tx.gateway_status ?? null,
    payment_processing_fee: tx.payment_processing_fee ?? null,
    bitbanker_conversion_snapshot: tx.bitbanker_conversion_snapshot ?? null,
    settlement_metadata: tx.settlement_metadata ?? null,
    fee_amount: tx.fee_amount ?? null,
    total_amount: tx.total_amount ?? null,
    reference: tx.reference ?? null,
    transaction_source: tx.transaction_source ?? null,
  }
}

export function officeServiceLine(tx: CombinedTransaction) {
  return resolveTransactionListLine(
    {
      type: tx.type,
      transaction_source: tx.transaction_source ?? null,
      reference: tx.reference ?? null,
    },
    tx.hub_product_category ?? null,
    tx.hub_snapshot ?? null,
  )
}

export function officeServiceBadgeLabel(tx: CombinedTransaction): string {
  return transactionLinePrimaryBadge(officeServiceLine(tx))
}

export function officeServiceBadgeClass(tx: CombinedTransaction): string {
  const line = officeServiceLine(tx)
  if (line.kind === "referral_payout") return "bg-primary-tint text-primary-text hover:bg-primary-tint"
  if (line.kind === "send") return "bg-primary-tint text-primary-text hover:bg-primary-tint"
  if (line.kind === "experts") return "bg-refer-surface text-refer hover:bg-refer-surface"
  if (line.kind === "hub" && line.line === "food") return "bg-success-surface text-success-text hover:bg-success-surface"
  return "bg-warning-surface text-warning-text hover:bg-warning-surface"
}

/** Charge in `send_currency` — matches hub order dialog "Total to paid" (`total_amount` when set). */
export function officeTotalToPaidSendAmount(tx: CombinedTransaction): number {
  const total = Number(tx.total_amount)
  if (Number.isFinite(total) && total > 0) return total
  return Number(tx.send_amount) || 0
}

export function buildTransactionsById(transactions: any[] | undefined): Map<string, any> {
  const map = new Map<string, any>()
  for (const t of transactions || []) {
    const id = t?.transaction_id != null ? String(t.transaction_id).trim() : ""
    if (id) map.set(id, t)
  }
  return map
}

export function mapPayoutRequests(
  payouts: any[] | undefined,
  options?: {
    transactionsByTransactionId?: Map<string, any>
    exchangeRates?: { from_currency: string; to_currency: string; rate: number; status: string }[]
  },
): CombinedTransaction[] {
  if (!payouts?.length) return []
  const rateMap =
    options?.exchangeRates?.length && options.exchangeRates.length > 0
      ? buildRateMap(options.exchangeRates)
      : null

  return payouts.map((p: any) => {
    const linked =
      typeof p.linked_transaction_id === "string" && p.linked_transaction_id.trim()
        ? p.linked_transaction_id.trim()
        : ""
    const reserved =
      typeof p.payout_transaction_id === "string" && p.payout_transaction_id.trim()
        ? p.payout_transaction_id.trim()
        : ""
    const transactionId = linked || reserved || `payout-${p.id}`

    const sendAmount = Number(p.amount)
    const sendCurrency = (p.currency as string) || ""

    let receive_amount: number | undefined
    let receive_currency: string | undefined

    const linkedTx = linked && options?.transactionsByTransactionId?.get(linked)
    if (
      linkedTx &&
      linkedTx.receive_currency != null &&
      linkedTx.receive_amount != null &&
      !Number.isNaN(Number(linkedTx.receive_amount))
    ) {
      receive_amount = Number(linkedTx.receive_amount)
      receive_currency = linkedTx.receive_currency as string
    } else {
      receive_currency = (p.recipient as { currency?: string } | undefined)?.currency
      if (receive_currency) {
        if (rateMap) {
          const conv = convertWithRateMap(sendAmount, sendCurrency, receive_currency, rateMap)
          if (conv > 0 || sendCurrency === receive_currency) {
            receive_amount = sendCurrency === receive_currency ? sendAmount : conv
          }
        } else if (sendCurrency === receive_currency) {
          receive_amount = sendAmount
        }
      }
    }

    return {
      id: p.id,
      transaction_id: transactionId,
      type: "referral_payout" as const,
      payout_request_id: p.id,
      status: p.status,
      created_at: p.created_at,
      updated_at: p.updated_at,
      user: p.user,
      user_id: p.user_id,
      send_amount: sendAmount,
      send_currency: sendCurrency,
      receive_amount,
      receive_currency,
      recipient: p.recipient,
    }
  })
}

/** Hand moves allowed in Office; mirrors api/lib/transaction-transitions.ts. A finished transaction is retried or refunded, not edited. */
const MOVES: Record<string, string[]> = { pending: ["processing", "failed", "cancelled"], processing: ["completed", "failed", "cancelled"], completed: [], failed: [], cancelled: [], refunded: [] }
export const canMove = (from: string, to: string) => from === to ? false : !(from in MOVES) || MOVES[from]!.includes(to)

export function formatTimestamp(dateString: string) {
  const date = new Date(dateString)
  const month = date.toLocaleString("en-US", { month: "short" })
  const day = date.getDate().toString().padStart(2, "0")
  const year = date.getFullYear()
  const hours = date.getHours()
  const minutes = date.getMinutes().toString().padStart(2, "0")
  const ampm = hours >= 12 ? "PM" : "AM"
  const displayHours = hours % 12 || 12
  // Format: "Nov 07, 2025 • 7:29 PM"
  return `${month} ${day}, ${year} • ${displayHours}:${minutes} ${ampm}`
}

/**
 * Payment states worth a look. Red needs a person (money arrived but not the amount asked for). Amber is information: the
 * payment was honoured automatically (a late one, or a market move), with the amounts on the transfer. Release a payout only
 * after the transfer shows Converted: that is when the amount the recipient gets is final.
 */
export function getGatewayFlags(tx: { gateway_status?: string | null; settlement_metadata?: Record<string, unknown> | null }) {
  const repricing = (tx.settlement_metadata as { repricing?: { originalReceive: number; receive: number; currency: string } } | null | undefined)?.repricing
  const flags: { text: string; red: boolean }[] = []
  if (tx.gateway_status === "amount_mismatch") flags.push({ text: "Paid less than asked", red: true })
  if (tx.gateway_status === "usdt_shortfall") flags.push({ text: "USDT short, absorbed", red: false })
  if (repricing) flags.push({ text: `Repriced: ${repricing.receive} ${repricing.currency} (was ${repricing.originalReceive})`, red: false })
  return flags
}

export function getGatewayFlag(tx: { gateway_status?: string | null; settlement_metadata?: Record<string, unknown> | null }) {
  const flags = getGatewayFlags(tx)
  if (!flags.length) return null
  return (
    <>
      {flags.map((f) => (
        <Badge key={f.text} className={`mt-1 flex w-fit items-center ${f.red ? "bg-destructive-surface text-destructive-text hover:bg-destructive-surface" : "bg-warning-surface text-warning-text hover:bg-warning-surface"}`}>
          <AlertCircle className="h-3 w-3 mr-1" />
          {f.text}
        </Badge>
      ))}
    </>
  )
}

export function getStatusBadge(status: string) {
  const statusConfig = {
    pending: { color: "bg-warning-surface text-warning-text", icon: <Clock className="h-3 w-3 mr-1" /> },
    processing: { color: "bg-primary-tint text-primary-text", icon: <AlertCircle className="h-3 w-3 mr-1" /> },
    completed: { color: "bg-success-surface text-success-text", icon: <CheckCircle className="h-3 w-3 mr-1" /> },
    confirmed: { color: "bg-primary-tint text-primary-text", icon: <CheckCircle className="h-3 w-3 mr-1" /> },
    converting: { color: "bg-warning-surface text-warning-text", icon: <Clock className="h-3 w-3 mr-1" /> },
    converted: { color: "bg-primary-tint text-primary-text", icon: <AlertCircle className="h-3 w-3 mr-1" /> },
    deposited: { color: "bg-success-surface text-success-text", icon: <CheckCircle className="h-3 w-3 mr-1" /> },
    failed: { color: "bg-destructive-surface text-destructive-text", icon: <XCircle className="h-3 w-3 mr-1" /> },
    cancelled: { color: "bg-neutral-surface text-foreground", icon: <XCircle className="h-3 w-3 mr-1" /> },
    refunded: { color: "bg-refer-surface text-refer", icon: <AlertCircle className="h-3 w-3 mr-1" /> },
  }

  const config = statusConfig[status as keyof typeof statusConfig] || statusConfig.pending

  return (
    <Badge className={`${config.color} hover:${config.color} flex items-center`}>
      {config.icon}
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </Badge>
  )
}

const formatTime = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const rest = (seconds % 60).toString().padStart(2, "0")
  return hours > 0 ? `${hours}:${minutes.toString().padStart(2, "0")}:${rest}` : `${minutes}:${rest}`
}

/** Time left, delay or how long it took, against the receive currency's completion timer. Send transfers only. */
export function useTimerText(t: CombinedTransaction | null): string | null {
  const { data } = useOfficeData()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  if (!t || t.type !== "send" || t.status === "failed" || t.status === "cancelled") return null
  const duration = data?.currencies?.find((c: { code: string }) => c.code === t.receive_currency)?.receive_completion_timer_seconds ?? 3600
  const end = t.status === "completed" ? new Date(t.completed_at || t.updated_at || t.created_at).getTime() : now
  const elapsed = Math.floor((end - new Date(t.created_at).getTime()) / 1000)
  const delay = Math.max(0, elapsed - duration)
  if (t.status === "completed") return delay > 0 ? `Took ${formatTime(elapsed)} • Delayed ${formatTime(delay)}` : `Took ${formatTime(elapsed)}`
  return delay > 0 ? `Delayed ${formatTime(delay)}` : `Time left ${formatTime(Math.max(0, duration - elapsed))}`
}

/** Send, Hub and referral payout rows from the shared Office data, newest first. */
export function useTransactions() {
  const { data, loading } = useOfficeData()
  const build = (): CombinedTransaction[] => {
    if (!data?.transactions?.length && !data?.referralPayoutRequests?.length) return []
    const rows = excludeReferralPayoutMirrorTransactions(data.transactions).map((tx: any) => mapSendTransaction(tx))
    const payouts = mapPayoutRequests(data.referralPayoutRequests, {
      transactionsByTransactionId: buildTransactionsById(data.transactions),
      exchangeRates: data.exchangeRates || [],
    })
    return [...rows, ...payouts].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
  }
  const [transactions, setTransactions] = useState<CombinedTransaction[]>(build)
  useEffect(() => {
    setTransactions(build())
  }, [data]) // eslint-disable-line react-hooks/exhaustive-deps
  const pending = loading && transactions.length === 0 && !data?.transactions?.length && !data?.referralPayoutRequests?.length
  return { transactions, pending, data }
}

/** One record by its reference; older than the shared list's latest 200, it is read on its own. */
export function useTransaction(id: string) {
  const { transactions, pending, data } = useTransactions()
  const listed = transactions.find((t) => t.transaction_id === id) ?? null
  const [fetched, setFetched] = useState<CombinedTransaction | null>(null)
  const [fetching, setFetching] = useState(true)

  const reload = useCallback(async () => {
    const { data: row, error } = await supabase
      .from("transactions")
      .select(`
        *,
        user:users(first_name, last_name, email),
        recipient:recipients(full_name, bank_name, account_number, routing_number, sort_code, iban, swift_bic, currency, address_line1, address_line2, city, state, postal_code, transfer_type, checking_or_savings),
        delivery_address:delivery_addresses!delivery_address_id(address_line, phone)
      `)
      .eq("transaction_id", id)
      .maybeSingle()
    if (error) console.error("Office transaction:", error)
    let category: string | null = null
    if (row?.hub_product_id) {
      const { data: product } = await supabase.from("hub_products").select("category").eq("id", row.hub_product_id).maybeSingle()
      category = product?.category ?? null
    }
    setFetched(row?.transaction_id ? mapSendTransaction({ ...row, hub_product_category: category }) : null)
    setFetching(false)
  }, [id])

  const isListed = !!listed
  useEffect(() => {
    if (!isListed) void reload()
  }, [isListed, reload])

  const transaction = listed ?? (fetched?.transaction_id === id ? fetched : null)
  return { transaction, loading: !transaction && (pending || fetching), reload, data }
}
