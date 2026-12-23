/** Customer disputes: who may open one and until when, and telling Office and the seller. */
import { createServerClient } from "@/lib/supabase"
import { tEmail } from "@/lib/i18n/server"
import { adminCan } from "@/lib/admin-roles"
import { isMissingSchemaError } from "@/lib/safe-select"
import { defaultSenders, type Senders } from "@/lib/merchant/notify"

export const DISPUTE_WINDOW_DAYS = 14

type Order = { payment_state: string; fulfillment_state: string; updated_at?: string | null; events?: { kind: string; created_at: string }[] }

/** When the order was completed, from its history. */
export function completedAt(order: Order): string | null {
  const done = (order.events || []).filter((e) => e.kind === "fulfill").map((e) => e.created_at).sort()
  return done[0] ?? (order.fulfillment_state === "fulfilled" ? order.updated_at ?? null : null)
}

/**
 * A paid order can be disputed at any time while accepted or in progress, and until 14 days after it is completed.
 * `deadline` is set once the order is completed.
 */
export function disputeWindow(order: Order, now = Date.now()): { eligible: boolean; deadline: string | null } {
  if (order.payment_state !== "paid") return { eligible: false, deadline: null }
  if (order.fulfillment_state === "accepted" || order.fulfillment_state === "in_progress") return { eligible: true, deadline: null }
  if (order.fulfillment_state !== "fulfilled") return { eligible: false, deadline: null }
  const done = completedAt(order)
  if (!done) return { eligible: true, deadline: null }
  const deadline = Date.parse(done) + DISPUTE_WINDOW_DAYS * 86_400_000
  return { eligible: now <= deadline, deadline: new Date(deadline).toISOString() }
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")

/** Emails every active Office member who can work orders. Best effort: never undoes the dispute. */
export async function notifyOfficeOfDispute(order: { public_id: string }, reason: string, senders: Senders = defaultSenders): Promise<number> {
  try {
    const db = createServerClient()
    const { data, error } = await db.from("admin_users").select("id,email,role,status").eq("status", "active")
    if (error) return 0
    const staff = ((data || []) as { id: string; email: string; role: string }[]).filter((a) => a.email && adminCan(a.role, "orders.manage")).slice(0, 25)
    if (!staff.length) return 0
    const prefs = await db.from("users").select("id,preferred_language").in("id", staff.map((a) => a.id))
    const lang = new Map(((prefs.data || []) as { id: string; preferred_language?: string }[]).map((u) => [u.id, u.preferred_language]))
    let sent = 0
    for (const a of staff) {
      const lng = lang.get(a.id) || "en"
      const vars = { id: order.public_id, reason: tEmail(`office.disputeOpened.reasons.${reason}`, {}, lng) }
      const title = tEmail("office.disputeOpened.subject", vars, lng)
      const body = tEmail("office.disputeOpened.body", vars, lng)
      try {
        await senders.email(a.email, title, `<p>${esc(body)}</p>`, body)
        sent++
      } catch (e) {
        console.error("office dispute email failed", (e as Error)?.message)
      }
    }
    return sent
  } catch (e) {
    console.error("office dispute email failed", (e as Error)?.message)
    return 0
  }
}

/** The latest dispute on an order for the seller's view, or null (also before office-order-actions.sql has run). */
export async function disputeSummary(orderId: string): Promise<{ status: string; reason: string; createdAt: string } | null> {
  const { data, error } = await createServerClient().from("order_disputes").select("status,reason,created_at").eq("order_id", orderId).order("created_at", { ascending: false }).limit(1)
  if (error) {
    if (!isMissingSchemaError(error)) console.error("dispute lookup failed", error.message)
    return null
  }
  const d = (data as { status: string; reason: string; created_at: string }[] | null)?.[0]
  return d ? { status: d.status, reason: d.reason, createdAt: d.created_at } : null
}
