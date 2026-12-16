import { shortName } from "@/lib/short-name"
import { resolveTransactionListLine, transactionListLineIconKind, type TransactionListLineIconKind } from "@ciuna/shared"
import type { CombinedTransaction } from "./types"

export const REFERRAL_PAYOUT_PREFIX = "REFERRAL_PAYOUT:"

export function isReferralPayout(tx: Pick<CombinedTransaction, "reference">): boolean {
  return typeof tx.reference === "string" && tx.reference.startsWith(REFERRAL_PAYOUT_PREFIX)
}

export function isHubTransaction(tx: Pick<CombinedTransaction, "transaction_source" | "type">): boolean {
  return tx.transaction_source === "hub" || tx.type === "hub"
}

export type FilterChip = "all" | "send" | "hub" | "food" | "mart" | "bookings" | "referral"

export function activityKind(tx: CombinedTransaction): TransactionListLineIconKind {
  return transactionListLineIconKind(
    resolveTransactionListLine(
      { type: tx.type, transaction_source: tx.transaction_source, reference: tx.reference },
      tx.hub_product_category,
      tx.hub_snapshot,
      tx.marketplace_order?.line,
    ),
  )
}

export function activityKindLabelKey(kind: TransactionListLineIconKind): string {
  if (kind === "referral") return "orders.badgeReferral"
  if (kind === "experts") return "orders.chipBookings"
  if (kind === "hub_food") return "orders.badgeFood"
  if (kind === "hub_mart") return "orders.badgeMart"
  return "orders.chipSend"
}

/** An expert booking: a marketplace order on the experts line. */
export function isBookingTransaction(tx: CombinedTransaction): boolean {
  return tx.marketplace_order?.line === "experts"
}

export function matchesFilterChip(tx: CombinedTransaction, chip: FilterChip): boolean {
  if (chip === "all") return true
  const kind = activityKind(tx)
  if (chip === "referral") return kind === "referral"
  if (chip === "bookings") return kind === "experts"
  if (chip === "hub") return kind === "hub_food" || kind === "hub_mart"
  if (chip === "food") return kind === "hub_food"
  if (chip === "mart") return kind === "hub_mart"
  if (chip === "send") return kind === "send"
  return false
}

export function matchesSearch(tx: CombinedTransaction, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  const productTitle =
    tx.hub_snapshot && typeof tx.hub_snapshot.productTitle === "string" ? tx.hub_snapshot.productTitle : ""
  const haystack = [
    tx.transaction_id,
    tx.recipient?.full_name,
    tx.delivery_address_line,
    productTitle,
    tx.send_amount != null ? String(tx.send_amount) : "",
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
  return haystack.includes(q)
}

/** Normalizes legacy/adjacent status values onto the 5 canonical ones for UI purposes. */
export function statusTone(status?: string | null): "pending" | "processing" | "completed" | "failed" | "cancelled" | "refunded" {
  const s = String(status || "").toLowerCase()
  if (s === "completed" || s === "deposited") return "completed"
  if (s === "processing" || s === "converting" || s === "converted") return "processing"
  if (s === "failed") return "failed"
  if (s === "cancelled") return "cancelled"
  if (s === "refunded") return "refunded"
  return "pending"
}

/**
 * The status to show for a row. A marketplace order keeps its own state beside the transaction's, and the transaction
 * row can stay "pending" after the order was cancelled, expired or refunded, so the order's state wins.
 */
export function effectiveStatus(tx: Pick<CombinedTransaction, "status" | "marketplace_order">): string | null | undefined {
  const o = tx.marketplace_order
  if (!o) return tx.status
  if (o.payment_state === "refunded" || o.payment_state === "refund_pending") return "refunded"
  if (o.fulfillment_state === "cancelled" || o.payment_state === "expired" || o.payment_state === "failed") return "cancelled"
  if (o.fulfillment_state === "fulfilled") return "completed"
  return tx.status
}

type TFunc = (key: string, options?: Record<string, unknown>) => string

export function statusLabel(t: TFunc, status?: string | null): string {
  const tone = statusTone(status)
  if (tone === "completed") return t("txTimeline.completed")
  if (tone === "processing") return t("txTimeline.processing")
  if (tone === "failed") return t("orders.statusFailed")
  if (tone === "cancelled") return t("orders.statusCancelled")
  if (tone === "refunded") return t("orders.statusRefunded")
  return t("orders.statusPending")
}

export function formatDateTimeLine(dateString?: string | null, locale = "en"): string {
  if (!dateString) return ""
  const date = new Date(dateString)
  if (Number.isNaN(date.getTime())) return ""
  try {
    return new Intl.DateTimeFormat(locale, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(date)
  } catch {
    return date.toLocaleString()
  }
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`
}

export function dayHeading(dateString: string, t: TFunc, locale = "en"): string {
  const date = new Date(dateString)
  const now = new Date()
  const yesterday = new Date(now)
  yesterday.setDate(now.getDate() - 1)
  if (dayKey(date) === dayKey(now)) return t("orders.groupToday")
  if (dayKey(date) === dayKey(yesterday)) return t("orders.groupYesterday")
  try {
    return new Intl.DateTimeFormat(locale, { month: "short", day: "numeric", year: "numeric" })
      .format(date)
      .toUpperCase()
  } catch {
    return date.toDateString()
  }
}

export type TransactionGroup = { heading: string; rows: CombinedTransaction[] }

export function groupByDay(rows: CombinedTransaction[], t: TFunc, locale = "en"): TransactionGroup[] {
  const groups: TransactionGroup[] = []
  for (const tx of rows) {
    if (!tx.created_at) continue
    const heading = dayHeading(tx.created_at, t, locale)
    const last = groups[groups.length - 1]
    if (last && last.heading === heading) last.rows.push(tx)
    else groups.push({ heading, rows: [tx] })
  }
  return groups
}

/** What the row is about: the product, the recipient, the delivery address or a generic order. */
export function transactionTitle(tx: CombinedTransaction, t: TFunc): string {
  if (isReferralPayout(tx)) return t("transactions.referralPayout")
  const snap = tx.hub_snapshot as
    | { productTitle?: unknown; vendorName?: unknown; items?: { title?: unknown; quantity?: unknown }[] }
    | null
    | undefined
  // Cart orders store "Vendor · count" as productTitle, which reads as noise in a list. Name what was bought instead:
  // the item for a one-item order, the vendor (or first item + count) for several.
  const items = Array.isArray(snap?.items) ? snap.items.filter((i) => typeof i?.title === "string" && i.title.trim()) : []
  if (items.length === 1) return String(items[0]!.title)
  if (items.length > 1) {
    const vendor = typeof snap?.vendorName === "string" ? snap.vendorName.trim() : ""
    return vendor || t("orders.rowItemsMore", { title: String(items[0]!.title), count: items.length - 1, defaultValue: `${String(items[0]!.title)} +${items.length - 1}` })
  }
  if (snap && typeof snap.productTitle === "string" && snap.productTitle.trim()) return snap.productTitle
  if (tx.recipient?.full_name?.trim()) {
    return t("orders.rowSentTo", {
      name: shortName(tx.recipient.full_name),
      defaultValue: `Sent to ${shortName(tx.recipient.full_name)}`,
    })
  }
  if (tx.delivery_address_line?.trim()) return tx.delivery_address_line
  return t(activityKindLabelKey(activityKind(tx)), { defaultValue: "Activity" })
}

const ACTIVE_WINDOW_MS = 14 * 24 * 60 * 60 * 1000
/** Same windows as the payment-expiry trigger. Used when a list row was stored without `payment_expires_at`. */
const BITBANKER_WINDOW_MS = 58 * 60 * 1000
const YOOKASSA_WINDOW_MS = 15 * 60 * 1000
const FUNDS_IN_FLIGHT = new Set(["paid", "processing", "succeeded", "confirmed", "authorized", "amount_mismatch", "converted"])

/** When this pending payment stops being payable. Null when the row has no payment window. */
export function paymentDeadlineMs(
  tx: Pick<CombinedTransaction, "payment_expires_at" | "payment_provider" | "created_at">,
): number | null {
  if (tx.payment_expires_at) {
    const at = new Date(tx.payment_expires_at).getTime()
    return Number.isFinite(at) ? at : null
  }
  const created = tx.created_at ? new Date(tx.created_at).getTime() : NaN
  if (!Number.isFinite(created)) return null
  if (tx.payment_provider === "bitbanker") return created + BITBANKER_WINDOW_MS
  if (tx.payment_provider === "yookassa") return created + YOOKASSA_WINDOW_MS
  return null
}

/** Pending, unpaid, and past the payment window. The order should open as timed out, with no pay button. */
export function paymentWindowClosed(
  tx: Pick<CombinedTransaction, "status" | "marketplace_order" | "payment_expires_at" | "payment_provider" | "created_at" | "gateway_status">,
  now = Date.now(),
): boolean {
  if (statusTone(effectiveStatus(tx)) !== "pending") return false
  if (FUNDS_IN_FLIGHT.has(String(tx.gateway_status || ""))) return false
  const deadline = paymentDeadlineMs(tx)
  return deadline != null && deadline <= now
}

/** Still moving: pending or processing, started in the last 14 days (older ones are stale, not "now"). */
export function isActiveTransaction(tx: CombinedTransaction, now = Date.now()): boolean {
  if (isReferralPayout(tx)) return false
  const tone = statusTone(effectiveStatus(tx))
  if (tone !== "pending" && tone !== "processing") return false
  const created = tx.created_at ? new Date(tx.created_at).getTime() : NaN
  return Number.isFinite(created) && now - created <= ACTIVE_WINDOW_MS
}

/**
 * Waiting on the customer: unpaid and the payment window has not closed. Pinned at the top of Activity with a Pay button,
 * so an order that needs money is never buried among finished ones.
 */
export function needsAction(tx: CombinedTransaction, now = Date.now()): boolean {
  if (isReferralPayout(tx)) return false
  if (statusTone(effectiveStatus(tx)) !== "pending") return false
  if (paymentWindowClosed(tx, now)) return false
  const exp = paymentDeadlineMs(tx)
  if (exp != null) return exp > now
  // No deadline (marketplace orders): treat it as waiting only while it is recent.
  const created = tx.created_at ? new Date(tx.created_at).getTime() : NaN
  return Number.isFinite(created) && now - created <= ACTIVE_WINDOW_MS
}
