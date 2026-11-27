"use client"

import { useState, useEffect } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Badge } from "@/components/ui/badge"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import {
  Search,
  Download,
  Receipt,
  Eye,
  CheckCircle,
  Clock,
  XCircle,
  AlertCircle,
  ArrowUpDown,
  X,
  ChevronDown,
} from "lucide-react"
import { formatCurrency, roundMoney } from "@/utils/currency"
import {
  getAccountTypeConfigFromCurrency,
  formatFieldValue,
} from "@/lib/currency-account-types"
import { OfficeTransactionsSkeleton } from "@/components/office-transactions-skeleton"
import { officeDataStore } from "@/lib/office-data-store"
import { useOfficeData } from "@/hooks/use-office-data"
import { officeFetch } from "@/lib/api-client"
import { usePermissions } from "@/lib/permissions"
import { Textarea } from "@/components/ui/textarea"
import { buildRateMap, convertWithRateMap } from "@/lib/referral-currency"
import { cn } from "@/lib/utils"
import {
  isReferralPayoutMirrorReference,
  resolveTransactionListLine,
  transactionLinePrimaryBadge,
} from "@ciuna/shared"

/**
 * Office only: exclude `transactions` mirror rows (`REFERRAL_PAYOUT:…`) so payouts are not
 * duplicated when we also list rows from `referral_payout_requests`.
 */
function excludeReferralPayoutMirrorTransactions<T extends { reference?: string | null }>(rows: T[] | undefined) {
  return (rows || []).filter((tx) => !isReferralPayoutMirrorReference(tx.reference))
}

interface CombinedTransaction {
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
function mapSendTransaction(tx: any): CombinedTransaction {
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

function officeServiceLine(tx: CombinedTransaction) {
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

function officeServiceBadgeLabel(tx: CombinedTransaction): string {
  return transactionLinePrimaryBadge(officeServiceLine(tx))
}

function officeServiceBadgeClass(tx: CombinedTransaction): string {
  const line = officeServiceLine(tx)
  if (line.kind === "referral_payout") return "bg-primary-tint text-primary-text hover:bg-primary-tint"
  if (line.kind === "send") return "bg-primary-tint text-primary-text hover:bg-primary-tint"
  if (line.kind === "experts") return "bg-refer-surface text-refer hover:bg-refer-surface"
  if (line.kind === "hub" && line.line === "food") return "bg-success-surface text-success-text hover:bg-success-surface"
  return "bg-warning-surface text-warning-text hover:bg-warning-surface"
}

/** Charge in `send_currency` — matches hub order dialog "Total to paid" (`total_amount` when set). */
function officeTotalToPaidSendAmount(tx: CombinedTransaction): number {
  const total = Number(tx.total_amount)
  if (Number.isFinite(total) && total > 0) return total
  return Number(tx.send_amount) || 0
}

function buildTransactionsById(transactions: any[] | undefined): Map<string, any> {
  const map = new Map<string, any>()
  for (const t of transactions || []) {
    const id = t?.transaction_id != null ? String(t.transaction_id).trim() : ""
    if (id) map.set(id, t)
  }
  return map
}

function mapPayoutRequests(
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
const canMove = (from: string, to: string) => from === to ? false : !(from in MOVES) || MOVES[from]!.includes(to)

export default function AdminTransactionsPage() {
  const perms = usePermissions()
  const [reasonAction, setReasonAction] = useState<{ kind: "retry" | "refund"; id: string } | null>(null)
  const [reasonText, setReasonText] = useState("")
  const [reasonBusy, setReasonBusy] = useState(false)
  const [reasonError, setReasonError] = useState("")
  const { data: adminData, loading: adminDataLoading } = useOfficeData()
  
  // Initialize from cache synchronously to prevent flicker
  const getInitialTransactions = (): CombinedTransaction[] => {
    if (!adminData?.transactions?.length && !adminData?.referralPayoutRequests?.length) return []
    // Transform transactions to match CombinedTransaction interface
    const rows = excludeReferralPayoutMirrorTransactions(adminData.transactions).map((tx: any) =>
      mapSendTransaction(tx),
    )
    const payoutOpts = {
      transactionsByTransactionId: buildTransactionsById(adminData.transactions),
      exchangeRates: adminData.exchangeRates || [],
    }
    const payouts = mapPayoutRequests(adminData.referralPayoutRequests, payoutOpts)
    return [...rows, ...payouts].sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    )
  }

  const [transactions, setTransactions] = useState<CombinedTransaction[]>(() => getInitialTransactions())
  const [loading, setLoading] = useState(!adminData?.transactions) // Only show loading if no cached data
  const [searchTerm, setSearchTerm] = useState("")
  const [statusFilter, setStatusFilter] = useState("all")
  const [typeFilter, setTypeFilter] = useState<
    "all" | "send" | "hub" | "food" | "mart" | "referral_payout"
  >("all")
  const [currencyFilter, setCurrencyFilter] = useState("all")
  const [selectedTransaction, setSelectedTransaction] = useState<CombinedTransaction | null>(null)
  const [currentTime, setCurrentTime] = useState(Date.now())
  const [timerDuration, setTimerDuration] = useState(3600)

  useEffect(() => {
    if (!selectedTransaction?.receive_currency || !adminData?.currencies?.length) return
    const row = adminData.currencies.find((c: { code: string }) => c.code === selectedTransaction.receive_currency)
    setTimerDuration(row?.receive_completion_timer_seconds ?? 3600)
  }, [selectedTransaction, adminData?.currencies])

  // Update transactions when adminData changes (from realtime updates or initial load)
  useEffect(() => {
    if (adminData?.transactions || adminData?.referralPayoutRequests?.length) {
      // Transform transactions to match CombinedTransaction interface
      const transformedTransactions: CombinedTransaction[] = excludeReferralPayoutMirrorTransactions(
        adminData.transactions,
      ).map((tx: any) => mapSendTransaction(tx))
      const payoutOpts = {
        transactionsByTransactionId: buildTransactionsById(adminData.transactions),
        exchangeRates: adminData.exchangeRates || [],
      }
      const payoutRows = mapPayoutRequests(adminData.referralPayoutRequests, payoutOpts)
      const merged = [...transformedTransactions, ...payoutRows].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      )
      setTransactions(merged)
      setLoading(false)
    } else if (!adminDataLoading) {
      // If adminData is loaded but has no transactions, set empty array
      setTransactions([])
      setLoading(false)
    }
  }, [adminData, adminDataLoading])

  // Update current time every second
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(Date.now())
    }, 1000)

    return () => clearInterval(timer)
  }, [])

  // Only show skeleton if we're truly loading and have no data
  if (
    (loading || adminDataLoading) &&
    transactions.length === 0 &&
    !adminData?.transactions?.length &&
    !adminData?.referralPayoutRequests?.length
  ) {
    return (
      <OfficeDashboardLayout>
        <OfficeTransactionsSkeleton />
      </OfficeDashboardLayout>
    )
  }

  const filteredTransactions = transactions.filter((transaction) => {
    const q = searchTerm.toLowerCase()
    const hubTitle =
      transaction.type === "hub" && transaction.hub_snapshot && typeof transaction.hub_snapshot.productTitle === "string"
        ? String(transaction.hub_snapshot.productTitle).toLowerCase()
        : ""
    const matchesSearch =
      searchTerm === "" ||
      transaction.transaction_id?.toLowerCase().includes(q) ||
      transaction.user?.email?.toLowerCase().includes(q) ||
      hubTitle.includes(q) ||
      (transaction.type === "referral_payout" &&
        transaction.recipient?.full_name?.toLowerCase().includes(q)) ||
      ((transaction.type === "send" || transaction.type === "hub") &&
        (transaction.delivery_address_line?.toLowerCase()?.includes(q) ||
          transaction.delivery_phone?.toLowerCase()?.includes(q)))

    const matchesStatus = statusFilter === "all" || transaction.status === statusFilter
    const line = officeServiceLine(transaction)
    const lineIsHubFood = transaction.type === "hub" && line.kind === "hub" && line.line === "food"
    const lineIsHubMart = transaction.type === "hub" && line.kind === "hub" && line.line === "mart"

    const matchesType =
      typeFilter === "all" ||
      (typeFilter === "referral_payout" && transaction.type === "referral_payout") ||
      (typeFilter === "send" && transaction.type === "send") ||
      (typeFilter === "hub" && transaction.type === "hub") ||
      (typeFilter === "food" && lineIsHubFood) ||
      (typeFilter === "mart" && lineIsHubMart)

    const matchesCurrency =
      currencyFilter === "all" ||
      ((transaction.type === "send" || transaction.type === "hub") &&
        (transaction.send_currency === currencyFilter || transaction.receive_currency === currencyFilter)) ||
      (transaction.type === "referral_payout" &&
        (transaction.send_currency === currencyFilter || transaction.recipient?.currency === currencyFilter))

    return matchesSearch && matchesStatus && matchesType && matchesCurrency
  })

  const formatTimestamp = (dateString: string) => {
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

  const formatDate = (dateString: string) => {
    const date = new Date(dateString)
    const month = date.toLocaleString("en-US", { month: "short" })
    const day = date.getDate().toString().padStart(2, "0")
    const year = date.getFullYear()
    // Format: "Nov 07, 2025"
    return `${month} ${day}, ${year}`
  }

  /**
   * Payment states worth a look. Red needs a person (money arrived but not the amount asked for). Amber is information: the
   * payment was honoured automatically (a late one, or a market move), with the amounts on the transfer. Release a payout only
   * after the transfer shows Converted: that is when the amount the recipient gets is final.
   */
  const getGatewayFlag = (tx: { gateway_status?: string | null; settlement_metadata?: Record<string, unknown> | null }) => {
    const repricing = (tx.settlement_metadata as { repricing?: { originalReceive: number; receive: number; currency: string } } | null | undefined)?.repricing
    const flags: { text: string; red: boolean }[] = []
    if (tx.gateway_status === "amount_mismatch") flags.push({ text: "Paid less than asked", red: true })
    if (tx.gateway_status === "usdt_shortfall") flags.push({ text: "USDT short, absorbed", red: false })
    if (repricing) flags.push({ text: `Repriced: ${repricing.receive} ${repricing.currency} (was ${repricing.originalReceive})`, red: false })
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

  const getStatusBadge = (status: string) => {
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
    } finally {
      setReasonBusy(false)
    }
  }

  const handleStatusUpdate = async (transactionId: string, newStatus: string) => {
    try {
      await officeDataStore.updateTransactionStatus(transactionId, newStatus)

      // Update selectedTransaction if it's the one being updated
      if (selectedTransaction?.transaction_id === transactionId) {
        setSelectedTransaction((prev) => (prev ? { ...prev, status: newStatus as any } : null))
      }
    } catch (err) {
      console.error("Error updating transaction status:", err)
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
      if (selectedTransaction?.transaction_id === tx.transaction_id) {
        setSelectedTransaction((prev) => (prev ? { ...prev, status: newStatus } : null))
      }
    } catch (e) {
      console.error("Error updating referral payout status:", e)
    }
  }

  // Calculate elapsed time in seconds (pass `tx` from the open row’s dialog to avoid stale `selectedTransaction`)
  const getElapsedTime = (tx?: CombinedTransaction | null): number => {
    const t = tx ?? selectedTransaction
    if (!t) return 0

    const createdAt = new Date(t.created_at).getTime()

    if (t.status === "completed") {
      const completedAt = (t as any).completed_at
        ? new Date((t as any).completed_at).getTime()
        : new Date((t as any).updated_at || t.created_at).getTime()
      return Math.floor((completedAt - createdAt) / 1000)
    } else {
      return Math.floor((currentTime - createdAt) / 1000)
    }
  }

  const getRemainingTime = (tx?: CombinedTransaction | null): number => {
    const elapsed = getElapsedTime(tx)
    const remaining = timerDuration - elapsed
    return Math.max(0, remaining)
  }

  const getDelay = (tx?: CombinedTransaction | null): number => {
    const t = tx ?? selectedTransaction
    if (!t) return 0
    const elapsed = getElapsedTime(tx)
    const delay = elapsed - timerDuration
    return Math.max(0, delay)
  }

  // Format time for display
  const formatTime = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600)
    const minutes = Math.floor((seconds % 3600) / 60)
    const remainingSeconds = seconds % 60

    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, "0")}:${remainingSeconds.toString().padStart(2, "0")}`
    }
    return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`
  }

  const getTimerDisplay = (tx?: CombinedTransaction | null): string | null => {
    const t = tx ?? selectedTransaction
    if (!t) return null
    if (t.type === "referral_payout" || t.type === "hub") return null

    if (t.status === "failed" || t.status === "cancelled") {
      return null
    }

    if (t.status === "completed") {
      const elapsed = getElapsedTime(tx)
      const delay = getDelay(tx)

      if (delay > 0) {
        return `Took ${formatTime(elapsed)} • Delayed ${formatTime(delay)}`
      } else {
        return `Took ${formatTime(elapsed)}`
      }
    } else {
      const remaining = getRemainingTime(tx)
      const delay = getDelay(tx)

      if (remaining <= 0 && delay > 0) {
        return `Delayed ${formatTime(delay)}`
      }

      return `Time left ${formatTime(remaining)}`
    }
  }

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

  const isHubTransaction = (tx: CombinedTransaction) => tx.type === "hub"

  const handleExport = () => {
    const csvContent = [
      ["Transaction ID", "Date", "User", "From", "To", "Total to paid (send)", "Receive Amount", "Status", "Recipient"].join(
        ",",
      ),
      ...filteredTransactions.map((t: any) =>
        [
          t.transaction_id,
          formatTimestamp(t.created_at),
          `${t.user?.first_name} ${t.user?.last_name}`,
          t.send_currency,
          t.receive_currency,
          officeTotalToPaidSendAmount(t),
          t.receive_amount,
          t.status,
          t.recipient?.full_name || "",
        ].join(","),
      ),
    ].join("\n")

    const blob = new Blob([csvContent], { type: "text/csv" })
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement("a")
    a.href = url
    a.download = "transactions.csv"
    a.click()
  }

  const filtersActive = !!searchTerm || statusFilter !== "all" || currencyFilter !== "all" || typeFilter !== "all"
  const clearFilters = () => {
    setSearchTerm("")
    setStatusFilter("all")
    setCurrencyFilter("all")
    setTypeFilter("all")
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Transactions"
          description="Send, Hub, Food, Mart and referral payout transactions. Open one to check it and update its status."
          actions={
            <Button onClick={handleExport} variant="outline" disabled={filteredTransactions.length === 0}>
              <Download className="size-4" aria-hidden />
              Export CSV
            </Button>
          }
        />

        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <div className="w-full space-y-1.5 sm:w-auto sm:min-w-[300px] sm:flex-1">
            <label htmlFor="tx-search" className="block text-xs text-muted-foreground">Search</label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input
                id="tx-search"
                placeholder="Transaction ID, email, recipient or Hub order"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-9 pr-10"
              />
              {searchTerm && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-1.5 top-1/2 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <X className="size-4" aria-hidden />
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tx-type" className="block text-xs text-muted-foreground">Type</label>
            <Select value={typeFilter} onValueChange={(v) => setTypeFilter(v as typeof typeFilter)}>
              <SelectTrigger id="tx-type" className="w-[170px]">
                <SelectValue placeholder="Type" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                <SelectItem value="send">Send money</SelectItem>
                <SelectItem value="hub">Hub (all)</SelectItem>
                <SelectItem value="food">Food</SelectItem>
                <SelectItem value="mart">Mart</SelectItem>
                <SelectItem value="referral_payout">Referral</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tx-status" className="block text-xs text-muted-foreground">Status</label>
            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger id="tx-status" className="w-[170px]">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All statuses</SelectItem>
                <SelectItem value="pending">Pending</SelectItem>
                <SelectItem value="processing">Processing</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
                <SelectItem value="confirmed">Confirmed</SelectItem>
                <SelectItem value="converting">Converting</SelectItem>
                <SelectItem value="converted">Converted</SelectItem>
                <SelectItem value="deposited">Deposited</SelectItem>
                <SelectItem value="failed">Failed</SelectItem>
                <SelectItem value="cancelled">Cancelled</SelectItem>
                <SelectItem value="refunded">Refunded</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="tx-currency" className="block text-xs text-muted-foreground">Currency</label>
            <Select value={currencyFilter} onValueChange={setCurrencyFilter}>
              <SelectTrigger id="tx-currency" className="w-[150px]">
                <SelectValue placeholder="Currency" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All currencies</SelectItem>
                {adminData?.currencies?.map((currency: any) => (
                  <SelectItem key={currency.code} value={currency.code}>
                    {currency.code}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {filtersActive && (
            <Button variant="ghost" onClick={clearFilters}>
              Clear
            </Button>
          )}
        </div>

        {/* Transactions Table */}
        <Card className="gap-0 overflow-hidden py-0">
          <div>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Transaction ID</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>User</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredTransactions.map((transaction: any) => (
                  <TableRow key={transaction.id}>
                    <TableCell className="font-mono text-sm">{transaction.transaction_id}</TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatTimestamp(transaction.created_at)}</TableCell>
                    <TableCell className="max-w-[220px]">
                      <div>
                        <div className="truncate font-medium">
                          {transaction.user?.first_name} {transaction.user?.last_name}
                        </div>
                        <div className="truncate text-sm text-muted-foreground" title={transaction.user?.email}>{transaction.user?.email}</div>
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <div className="flex flex-col items-end">
                        <Badge
                          className={cn(
                            "mb-0.5 text-[10px] font-medium px-1.5 py-0 h-5 leading-none",
                            officeServiceBadgeClass(transaction),
                          )}
                        >
                          {officeServiceBadgeLabel(transaction)}
                        </Badge>
                        <div className="font-medium">
                          {formatCurrency(
                            officeTotalToPaidSendAmount(transaction),
                            transaction.send_currency || "",
                          )}
                        </div>
                        {transaction.type === "referral_payout" &&
                        transaction.receive_currency != null &&
                        transaction.receive_amount != null ? (
                          <div className="text-sm text-muted-foreground">
                            →{" "}
                            {formatCurrency(transaction.receive_amount, transaction.receive_currency)}
                          </div>
                        ) : transaction.type === "hub" ? (
                          <div
                            className="text-sm text-muted-foreground truncate max-w-[200px]"
                            title={String(transaction.hub_snapshot?.productTitle || "")}
                          >
                            {String(transaction.hub_snapshot?.productTitle || "Hub order")}
                          </div>
                        ) : (
                          <div className="text-sm text-muted-foreground">
                            → {formatCurrency(transaction.receive_amount || 0, transaction.receive_currency || "")}
                          </div>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>{getStatusBadge(transaction.status)}{getGatewayFlag(transaction)}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <Dialog>
                          <DialogTrigger asChild>
                            <Button variant="outline" size="icon" aria-label={`View transaction ${transaction.transaction_id}`} onClick={() => setSelectedTransaction(transaction)}>
                              <Eye className="size-4" aria-hidden />
                            </Button>
                          </DialogTrigger>
                          <DialogContent className="max-w-4xl w-[min(100vw-2rem,56rem)] max-h-[90vh] flex flex-col">
                            <DialogHeader>
                              <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
                                <DialogTitle>
                                  {transaction.type === "referral_payout"
                                    ? "Referral payout"
                                    : transaction.type === "hub"
                                      ? "Order summary"
                                      : "Transaction Details"}
                                </DialogTitle>
                                {getTimerDisplay(transaction) && (
                                  <div className="flex items-center text-warning-text">
                                    <Clock className="h-4 w-4 mr-1" />
                                    <span className="font-mono text-sm">{getTimerDisplay(transaction)}</span>
                                  </div>
                                )}
                              </div>
                            </DialogHeader>
                              <div className="overflow-y-auto flex-1 min-h-0 pr-2 -mr-2 space-y-4">
                                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                  <div>
                                    <p className="text-xs font-medium text-muted-foreground">Transaction ID</p>
                                    <p className="font-mono">{transaction.transaction_id}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs font-medium text-muted-foreground">Status</p>
                                    <div className="mt-1">{getStatusBadge(transaction.status)}{getGatewayFlag(transaction)}</div>
                                  </div>
                                  <div>
                                    <p className="text-xs font-medium text-muted-foreground">User</p>
                                    <p>
                                      {transaction.user?.first_name} {transaction.user?.last_name}
                                    </p>
                                    <p className="text-sm text-muted-foreground">{transaction.user?.email}</p>
                                  </div>
                                  <div>
                                    <p className="text-xs font-medium text-muted-foreground">Date</p>
                                    <p>{formatTimestamp(transaction.created_at)}</p>
                                  </div>
                                  {transaction.type === "referral_payout" ? (
                                      <div className="sm:col-span-2 rounded-lg border border-primary-border bg-primary-tint p-4 space-y-2">
                                        <Badge className={cn(officeServiceBadgeClass(transaction))}>
                                          {officeServiceBadgeLabel(transaction)}
                                        </Badge>
                                        <p className="text-sm">
                                          <span className="font-medium">Withdrawal: </span>
                                          {formatCurrency(
                                            transaction.send_amount || 0,
                                            transaction.send_currency || "",
                                          )}
                                        </p>
                                        {transaction.receive_currency != null &&
                                          transaction.receive_amount != null && (
                                            <p className="text-sm">
                                              <span className="font-medium">Recipient receives: </span>
                                              {formatCurrency(
                                                transaction.receive_amount,
                                                transaction.receive_currency,
                                              )}
                                            </p>
                                          )}
                                        <p className="text-sm">
                                          <span className="font-medium">Recipient: </span>
                                          {transaction.recipient?.full_name} ({transaction.recipient?.bank_name})
                                        </p>
                                      </div>
                                  ) : transaction.type === "hub" ? (
                                      <div className="sm:col-span-2 rounded-lg border border-warning/30 bg-warning-surface p-4 space-y-4">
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
                                                <span className="min-w-0 text-muted-foreground">{items ? "Order" : "Product"}</span>
                                                <span className="text-right font-semibold text-foreground break-words max-w-[60%]">
                                                  {typeof snap?.productTitle === "string" ? snap.productTitle : "—"}
                                                </span>
                                              </div>
                                              {items ? (
                                                <div className="space-y-1 rounded-md bg-card/70 p-2">
                                                  {items.map((item, idx) => (
                                                    <div key={idx} className="flex min-w-0 items-start justify-between gap-2 text-xs">
                                                      <span className="min-w-0 truncate text-muted-foreground">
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
                                                  <span className="min-w-0 text-muted-foreground">Payment method</span>
                                                  <span className="text-right font-semibold text-foreground">Paid online</span>
                                                </div>
                                              ) : null}
                                              <div className="flex min-w-0 items-start justify-between gap-2">
                                                <span className="min-w-0 text-muted-foreground">Product price</span>
                                                <span className="shrink-0 text-right font-semibold tabular-nums">
                                                  {formatCurrency(productPrice, receiveCur)}
                                                </span>
                                              </div>
                                              <div className="flex min-w-0 items-start justify-between gap-2">
                                                <span className="min-w-0 text-muted-foreground">Hub fee</span>
                                                <span
                                                  className={`shrink-0 text-right font-semibold tabular-nums ${hubFeeRecv === 0 ? "text-success-text" : "text-foreground"}`}
                                                >
                                                  {hubFeeRecv === 0 ? "Free" : formatCurrency(hubFeeRecv, receiveCur)}
                                                </span>
                                              </div>
                                              <div className="flex min-w-0 items-start justify-between gap-2">
                                                <span className="min-w-0 text-muted-foreground">Exchange fee</span>
                                                <span
                                                  className={`shrink-0 text-right font-semibold tabular-nums ${corridorFee === 0 ? "text-success-text" : "text-foreground"}`}
                                                >
                                                  {corridorFee === 0
                                                    ? "Free"
                                                    : formatCurrency(corridorFee, sendCur)}
                                                </span>
                                              </div>
                                              <div className="flex min-w-0 items-start justify-between gap-2">
                                                <span className="min-w-0 text-muted-foreground">Subtotal</span>
                                                <span className="shrink-0 text-right font-semibold tabular-nums text-foreground">
                                                  {formatCurrency(subtotalRecv, receiveCur)}
                                                </span>
                                              </div>
                                              <div className="flex min-w-0 items-start justify-between gap-2">
                                                <span className="min-w-0 text-muted-foreground">Exchange rate</span>
                                                <span className="shrink-0 text-right text-sm tabular-nums">
                                                  {Number.isFinite(rate) && rate > 0
                                                    ? `1 ${sendCur} = ${rate.toFixed(2)} ${receiveCur}`
                                                    : "—"}
                                                </span>
                                              </div>
                                              <div className="flex min-w-0 items-start justify-between gap-2 border-t border-warning/80 pt-2">
                                                <span className="min-w-0 text-muted-foreground">Total paid</span>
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
                                          <p className="text-sm font-medium text-foreground">Fulfillment</p>
                                          <p className="text-sm text-foreground">
                                            <span className="font-medium">Name: </span>
                                            {String((transaction.hub_snapshot as { contactName?: string })?.contactName || "—")}
                                          </p>
                                          <p className="text-sm text-foreground">
                                            <span className="font-medium">Phone: </span>
                                            {String((transaction.hub_snapshot as { contactPhone?: string })?.contactPhone || "—")}
                                          </p>
                                          {(transaction.hub_snapshot as { deliveryAddressLine?: string })?.deliveryAddressLine ? (
                                            <p className="text-sm text-foreground">
                                              <span className="font-medium">Address: </span>
                                              {(transaction.hub_snapshot as { deliveryAddressLine: string }).deliveryAddressLine}
                                            </p>
                                          ) : null}
                                          {getHubComment(transaction) ? (
                                            <p className="text-sm text-foreground">
                                              <span className="font-medium">Comment: </span>
                                              {getHubComment(transaction)}
                                            </p>
                                          ) : null}
                                        </div>
                                      </div>
                                  ) : transaction.type === "send" ? (
                                    <>
                                      <div>
                                        <p className="text-xs font-medium text-muted-foreground">Send Amount</p>
                                        <p className="font-medium">
                                          {formatCurrency(
                                            transaction.send_amount || 0,
                                            transaction.send_currency || "",
                                          )}
                                        </p>
                                      </div>
                                      <div>
                                        <p className="text-xs font-medium text-muted-foreground">Receive Amount</p>
                                        <p className="font-medium">
                                          {formatCurrency(
                                            transaction.receive_amount || 0,
                                            transaction.receive_currency || "",
                                          )}
                                        </p>
                                      </div>
                                      {transaction.fulfillment_type === "cash_hand" ? (
                                        <div>
                                          <p className="text-xs font-medium text-muted-foreground">Cash at location</p>
                                          <div className="text-sm text-foreground space-y-1 mt-1">
                                            <p>
                                              <span className="text-muted-foreground">Address: </span>
                                              {transaction.delivery_address_line?.trim() || "—"}
                                            </p>
                                            <p>
                                              <span className="text-muted-foreground">Phone: </span>
                                              {transaction.delivery_phone?.trim() || "—"}
                                            </p>
                                            <p>
                                              <span className="text-muted-foreground">Logistics fee: </span>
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
                                          <p className="text-xs font-medium text-muted-foreground">Recipient</p>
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
                                                    Routing: {formatFieldValue(accountType, "routing_number", recipient.routing_number)}
                                                  </p>
                                                )}
                                                {accountType === "uk" && recipient.sort_code && (
                                                  <p className="font-mono text-xs">
                                                    Sort Code: {formatFieldValue(accountType, "sort_code", recipient.sort_code)}
                                                  </p>
                                                )}
                                                {recipient.account_number && (
                                                  <p className="font-mono text-xs">
                                                    {accountConfig?.fieldLabels.account_number || "Account Number"}: {recipient.account_number}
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
                                                        Transfer Type: <span className="font-medium">{recipient.transfer_type}</span>
                                                      </p>
                                                    )}
                                                    {recipient.checking_or_savings && (
                                                      <p className="text-xs">
                                                        Account Type: <span className="font-medium capitalize">{recipient.checking_or_savings}</span>
                                                      </p>
                                                    )}
                                                    {recipient.address_line1 && (
                                                      <p className="text-xs">
                                                        Address: {recipient.address_line1}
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
                                        <p className="text-xs font-medium text-muted-foreground">Exchange Rate</p>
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
                                    <p className="text-sm font-medium text-foreground">Bitbanker SBP</p>
                                    <p className="text-sm text-foreground">
                                      Invoice ID:{" "}
                                      <span className="font-mono text-xs">
                                        {transaction.gateway_payment_id || "—"}
                                      </span>
                                    </p>
                                    {transaction.payment_processing_fee != null ? (
                                      <p className="text-sm text-foreground">
                                        Payment processing fee:{" "}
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
                                    <BitbankerSettlementForm transaction={transaction} />
                                  </div>
                                ) : null}

                                {transaction.type === "send" && (
                                <div>
                                  <p className="text-xs font-medium text-muted-foreground">Receipt</p>
                                  {transaction.receipt_url ? (
                                    <div className="mt-1">
                                      <div className="flex items-center gap-2 p-2 bg-paper rounded-lg">
                                        <div className="w-8 h-8 bg-success-surface rounded-lg flex items-center justify-center">
                                          <CheckCircle className="h-4 w-4 text-success-text" />
                                        </div>
                                        <div className="flex-1">
                                          <p className="text-sm font-medium text-foreground">
                                            {transaction.receipt_filename || "Receipt"}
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
                                                    alert("Failed to access receipt: No URL returned from server.")
                                                  }
                                                } else {
                                                  const errorData = await response.json().catch(() => ({ error: "Unknown error" }))
                                                  alert(`Failed to access receipt: ${errorData.error || response.statusText || "Please try again."}`)
                                                }
                                              } catch (error: any) {
                                                console.error("Error fetching signed URL:", error)
                                                alert(`Failed to access receipt: ${error.message || "Please try again."}`)
                                              }
                                            } else {
                                              // Public URL - open directly (backward compatibility)
                                              window.open(receiptUrl, "_blank")
                                            }
                                          }}
                                        >
                                          <Eye className="h-4 w-4 mr-1" />
                                          View
                                        </Button>
                                      </div>
                                    </div>
                                  ) : (
                                    <p className="text-sm text-muted-foreground mt-1">No receipt uploaded</p>
                                  )}
                                </div>
                                )}

                                <div className="border-t pt-4">
                                  <p className="text-xs font-medium text-muted-foreground">Update status</p>
                                  {transaction.type === "referral_payout" ? (
                                    <div className="flex flex-wrap gap-2 mt-2">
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
                                    <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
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
                                </div>
                              </div>
                          </DialogContent>
                        </Dialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {filteredTransactions.length === 0 && (
              <EmptyState
                icon={Receipt}
                title={filtersActive ? "No transactions match" : "No transactions yet"}
                hint={filtersActive ? "Try other filters or clear them." : "Transactions appear here as customers pay."}
                action={filtersActive ? <Button variant="outline" onClick={clearFilters}>Clear filters</Button> : undefined}
              />
            )}
          </div>
          <div className="border-t px-4 py-3 text-sm text-muted-foreground" aria-live="polite">
            {filteredTransactions.length} {filteredTransactions.length === 1 ? "transaction" : "transactions"}
            {filtersActive ? ` of ${transactions.length}` : ""}
          </div>
        </Card>
      </div>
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
    </OfficeDashboardLayout>
  )
}

function BitbankerSettlementForm({ transaction }: { transaction: CombinedTransaction }) {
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
    } catch (e) {
      console.error(e)
      alert("Failed to save settlement metadata")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-2 border-t border-primary-border pt-3 mt-2">
      <p className="text-xs font-medium text-foreground uppercase tracking-wide">Settlement (TRC20 / payout)</p>
      <div className="space-y-1">
        <label htmlFor="stl-hash" className="block text-xs text-muted-foreground">TRC20 transaction hash</label>
        <Input id="stl-hash" value={trc20TxHash} onChange={(e) => setTrc20TxHash(e.target.value)} className="font-mono text-sm" />
      </div>
      <div className="space-y-1">
        <label htmlFor="stl-ref" className="block text-xs text-muted-foreground">Recipient payout reference</label>
        <Input id="stl-ref" value={payoutReference} onChange={(e) => setPayoutReference(e.target.value)} className="text-sm" />
      </div>
      <div className="space-y-1">
        <label htmlFor="stl-notes" className="block text-xs text-muted-foreground">Internal notes</label>
        <Input id="stl-notes" value={notes} onChange={(e) => setNotes(e.target.value)} className="text-sm" />
      </div>
      <Button type="button" onClick={() => void save()} disabled={saving}>
        {saving ? "Saving…" : "Save settlement"}
      </Button>
    </div>
  )
}
