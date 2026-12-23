import { createServerClient } from "@/lib/supabase"
import { tEmail } from "@/lib/i18n/server"
import { isMissingSchemaError } from "@/lib/safe-select"
import { sendPushToUser } from "@/lib/push"
import { nextAvailableFor } from "@/lib/expert-alerts"

/** Tell the customer that support replied, in their language. Never throws. */
export async function notifySupportReply(requestId: string): Promise<void> {
  try {
    const db = createServerClient()
    const { data: req } = await db.from("support_requests").select("user_id,subject,public_id").eq("id", requestId).maybeSingle()
    if (!req) return
    const { data: user } = await db.from("users").select("preferred_language").eq("id", (req as any).user_id).maybeSingle()
    const lng = (user as any)?.preferred_language
    await sendPushToUser((req as any).user_id, {
      title: tEmail("push.supportReply.title", {}, lng),
      body: tEmail("push.supportReply.body", { subject: (req as any).subject }, lng),
      data: { type: "support", requestId },
    }, "support")
  } catch (e) {
    console.error("support push failed", (e as Error)?.message)
  }
}

/** Order event kinds the customer is told about, and the age after which a late event is not worth a notification. */
export const ORDER_PUSH_KINDS = ["paid", "accept", "start", "ready", "out_for_delivery", "delivery_arranged", "delivery_updated", "fulfill", "cancel", "refund", "refund_approved", "reschedule", "dispute_resolved", "dispute_rejected"] as const
export const ORDER_PUSH_MAX_AGE_MS = 6 * 3600_000

export function orderPushWanted(kind: string, createdAt: string, now = Date.now()): boolean {
  return (ORDER_PUSH_KINDS as readonly string[]).includes(kind) && now - new Date(createdAt).getTime() <= ORDER_PUSH_MAX_AGE_MS
}

/**
 * One notification where a batch would say the same thing twice: accept and start arrive together when a seller accepts ("being prepared" is enough),
 * and a delivery arranged or corrected several times before the job runs is one message.
 */
export function dedupeOrderEvents<T extends { order_id: string; kind: string }>(events: T[]): T[] {
  const started = new Set(events.filter((e) => e.kind === "start").map((e) => e.order_id))
  const arranged = new Set(events.filter((e) => e.kind === "delivery_arranged").map((e) => e.order_id))
  const updated = new Set<string>()
  return events.filter((e) => {
    if (e.kind === "accept") return !started.has(e.order_id)
    if (e.kind !== "delivery_updated") return true
    if (arranged.has(e.order_id) || updated.has(e.order_id)) return false
    updated.add(e.order_id)
    return true
  })
}

/** Claims every order event not yet processed, then notifies the customer for the ones that matter. Safe to run often. */
export async function sendOrderNotifications(): Promise<{ claimed: number; sent: number }> {
  const db = createServerClient()
  const { data, error } = await db.from("marketplace_events").update({ notified_at: new Date().toISOString() }).is("notified_at", null).eq("customer_visible", true).select("id,order_id,kind,created_at").limit(200)
  if (error) throw new Error(error.message)
  const all = (data as any[]) || []
  const events = dedupeOrderEvents(all.filter((e) => orderPushWanted(e.kind, e.created_at)))
  let sent = 0
  for (const ev of events) {
    try {
      const { data: order } = await db.from("marketplace_orders").select("user_id,public_id").eq("id", ev.order_id).maybeSingle()
      if (!order) continue
      const { data: user } = await db.from("users").select("preferred_language").eq("id", (order as any).user_id).maybeSingle()
      const lng = (user as any)?.preferred_language
      const vars = { id: (order as any).public_id }
      sent += await sendPushToUser((order as any).user_id, {
        title: tEmail(`push.order.${ev.kind}.title`, vars, lng),
        body: tEmail(`push.order.${ev.kind}.body`, vars, lng),
        data: { type: "order", orderId: ev.order_id },
      }, "orders")
    } catch (e) {
      console.error("order push failed", (e as Error)?.message)
    }
  }
  return { claimed: ((data as any[]) || []).length, sent }
}

/** The seller wrote to the customer. Never throws. */
export async function notifyChatMessage(orderId: string, text: string): Promise<void> {
  try {
    const db = createServerClient()
    const { data: order } = await db.from("marketplace_orders").select("user_id").eq("id", orderId).maybeSingle()
    if (!order) return
    const { data: user } = await db.from("users").select("preferred_language").eq("id", (order as any).user_id).maybeSingle()
    await sendPushToUser((order as any).user_id, {
      title: tEmail("push.chat.title", {}, (user as any)?.preferred_language),
      body: text,
      data: { type: "chat", orderId },
      categoryId: "chat",
    }, "messages")
  } catch (e) {
    console.error("chat push failed", (e as Error)?.message)
  }
}

/** Transfer statuses the customer is told about, and how recent an event must be. */
export const TRANSFER_PUSH_STATUSES = ["processing", "completed", "deposited", "failed", "refunded"] as const
const TRANSFER_KEY: Record<string, string> = { processing: "processing", completed: "completed", deposited: "completed", failed: "failed", refunded: "refunded" }

export function transferPushWanted(status: string, createdAt: string, now = Date.now()): boolean {
  return (TRANSFER_PUSH_STATUSES as readonly string[]).includes(status) && now - new Date(createdAt).getTime() <= ORDER_PUSH_MAX_AGE_MS
}

/** Claims unprocessed transfer events and notifies the customer: payment received, delivered, failed, refunded (at most four per transfer). */
export async function sendTransferNotifications(): Promise<{ claimed: number; sent: number }> {
  const db = createServerClient()
  const { data, error } = await db.from("transfer_events").update({ notified_at: new Date().toISOString() }).is("notified_at", null).select("id,transaction_id,user_id,status,created_at").limit(200)
  if (error) {
    // The table exists only after transfer-events.sql has run; before that there is nothing to send.
    if (error.code === "42P01" || error.code === "PGRST205") return { claimed: 0, sent: 0 }
    throw new Error(error.message)
  }
  const events = ((data as any[]) || []).filter((e) => transferPushWanted(e.status, e.created_at))
  let sent = 0
  for (const ev of events) {
    try {
      const { data: tx } = await db.from("transactions").select("transaction_id,transaction_source,send_amount,send_currency,receive_amount,receive_currency,recipient_id").eq("id", ev.transaction_id).maybeSingle()
      if (!tx || (tx as any).transaction_source === "hub") continue
      const { data: rec } = (tx as any).recipient_id ? await db.from("recipients").select("full_name").eq("id", (tx as any).recipient_id).maybeSingle() : { data: null }
      const { data: user } = await db.from("users").select("preferred_language").eq("id", ev.user_id).maybeSingle()
      const lng = (user as any)?.preferred_language
      const key = TRANSFER_KEY[ev.status]
      const money = (n: unknown, c: unknown) => `${Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 })} ${String(c || "")}`.trim()
      const vars = { id: (tx as any).transaction_id, name: (rec as any)?.full_name || "", to: (rec as any)?.full_name ? ` → ${(rec as any).full_name}` : "", sent: money((tx as any).send_amount, (tx as any).send_currency), received: money((tx as any).receive_amount, (tx as any).receive_currency) }
      sent += await sendPushToUser(ev.user_id, {
        title: tEmail(`push.transfer.${key}.title`, vars, lng),
        body: tEmail(`push.transfer.${key}.body`, vars, lng),
        data: { type: "transfer", transactionId: (tx as any).transaction_id },
      }, "transfers")
    } catch (e) {
      console.error("transfer push failed", (e as Error)?.message)
    }
  }
  return { claimed: ((data as any[]) || []).length, sent }
}

export const BOOKING_REMINDER_LEAD_MS = 60 * 60_000
export const BOOKING_REMINDER_WINDOW_MS = 75 * 60_000

/** Bookings starting within the next 75 minutes are due a reminder (the job runs every minute, so each is caught well before it starts). */
export function reminderWindow(now = Date.now()): { from: string; to: string } {
  return { from: new Date(now).toISOString(), to: new Date(now + BOOKING_REMINDER_WINDOW_MS).toISOString() }
}

/** The https meeting link the expert added to a booking (latest "meeting_link" event), or null. Only https links reach a phone. */
export function joinUrlFromEvents(events: { message?: string | null; details?: { meetingUrl?: unknown } | null; created_at?: string }[] | null | undefined): string | null {
  const latest = [...(events || [])].sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")))[0]
  const url = String(latest?.details?.meetingUrl || String(latest?.message || "").split("\n")[0] || "").trim()
  return /^https:\/\/[^\s]{1,500}$/i.test(url) ? url : null
}

/** One reminder per confirmed booking, about an hour before it starts. Safe to run every minute. */
export async function sendBookingReminders(): Promise<{ claimed: number; sent: number }> {
  const db = createServerClient()
  const { from, to } = reminderWindow()
  const { data, error } = await db.from("expert_bookings").update({ reminder_sent_at: new Date().toISOString() }).eq("status", "confirmed").is("reminder_sent_at", null).gt("slot_start", from).lte("slot_start", to).select("user_id,expert_profile_id,transaction_id,slot_start").limit(100)
  if (error) {
    if (error.code === "42703" || error.code === "42P01" || error.code === "PGRST204") return { claimed: 0, sent: 0 }
    throw new Error(error.message)
  }
  let sent = 0
  for (const b of (data as any[]) || []) {
    try {
      const [{ data: order }, { data: expert }, { data: user }] = await Promise.all([
        db.from("marketplace_orders").select("id,public_id").eq("public_id", b.transaction_id).maybeSingle(),
        db.from("expert_profiles").select("display_name").eq("id", b.expert_profile_id).maybeSingle(),
        db.from("users").select("preferred_language").eq("id", b.user_id).maybeSingle(),
      ])
      if (!order) continue
      const lng = (user as any)?.preferred_language
      const vars = { name: (expert as any)?.display_name || "", id: (order as any).public_id }
      const { data: events } = await db.from("marketplace_events").select("message,details,created_at").eq("order_id", (order as any).id).eq("kind", "meeting_link").eq("customer_visible", true).order("created_at", { ascending: false }).limit(1)
      const joinUrl = joinUrlFromEvents(events as any[])
      sent += await sendPushToUser(b.user_id, {
        title: tEmail("push.booking.reminder.title", vars, lng),
        body: tEmail("push.booking.reminder.body", vars, lng),
        data: { type: "order", orderId: (order as any).id, ...(joinUrl ? { joinUrl } : {}) },
        ...(joinUrl ? { categoryId: "booking" as const } : {}),
      }, "orders")
    } catch (e) {
      console.error("booking reminder failed", (e as Error)?.message)
    }
  }
  return { claimed: ((data as any[]) || []).length, sent }
}

/** Pickups starting within the next 75 minutes are due a reminder, like bookings (the job runs every minute). */
export const PICKUP_REMINDER_WINDOW_MS = 75 * 60_000
/** A delivery request accepted this long ago with no carrier recorded earns the seller a nudge. Office shows the same threshold. */
export const DELIVERY_NUDGE_AFTER_HOURS = 3

/** "13:00": the slot start in the pickup point's own zone, so the buyer reads the time on the shop's clock. */
export function pickupTimeLabel(iso: string, timeZone: string | null | undefined, lng?: string | null): string {
  try {
    return new Intl.DateTimeFormat(lng || "en", { hour: "2-digit", minute: "2-digit", hourCycle: "h23", ...(timeZone ? { timeZone } : {}) }).format(new Date(iso))
  } catch {
    return ""
  }
}

/** One reminder per paid pickup order, about an hour before its slot. The code is not in the push. Safe to run every minute. */
export async function sendPickupReminders(now = Date.now()): Promise<{ claimed: number; sent: number }> {
  const db = createServerClient()
  const { data, error } = await db.rpc("marketplace_claim_pickup_reminders", { p_from: new Date(now).toISOString(), p_to: new Date(now + PICKUP_REMINDER_WINDOW_MS).toISOString(), p_limit: 100 })
  if (error) {
    if (isMissingSchemaError(error)) return { claimed: 0, sent: 0 }
    throw new Error(error.message)
  }
  let sent = 0
  for (const o of (data as { order_id: string; user_id: string; public_id: string; slot_start: string; snapshot: Record<string, any> | null }[]) || []) {
    try {
      const { data: user } = await db.from("users").select("preferred_language").eq("id", o.user_id).maybeSingle()
      const lng = (user as any)?.preferred_language
      const snap = o.snapshot || {}
      const vars = { id: o.public_id, time: pickupTimeLabel(o.slot_start, snap.pickupTimeZone, lng), place: snap.pickupPointName || snap.pickupLocation || "" }
      sent += await sendPushToUser(o.user_id, {
        title: tEmail("push.pickup.reminder.title", vars, lng),
        body: tEmail("push.pickup.reminder.body", vars, lng),
        data: { type: "order", orderId: o.order_id },
      }, "orders")
    } catch (e) {
      console.error("pickup reminder failed", (e as Error)?.message)
      // Release the claim so the next run tries again while the slot is still inside the window.
      await db.from("marketplace_orders").update({ pickup_reminder_sent_at: null }).eq("id", o.order_id)
    }
  }
  return { claimed: ((data as any[]) || []).length, sent }
}

/** Tells the seller (email and Telegram, through the seller outbox) about delivery requests still waiting for a carrier. One alert per order. */
export async function sendDeliveryNudges(): Promise<{ nudged: number }> {
  const { data, error } = await createServerClient().rpc("marketplace_claim_delivery_nudges", { p_after: `${DELIVERY_NUDGE_AFTER_HOURS} hours`, p_limit: 100 })
  if (error) {
    if (isMissingSchemaError(error)) return { nudged: 0 }
    throw new Error(error.message)
  }
  return { nudged: Number(data) || 0 }
}

/** Cancels online transfers whose payment window closed unpaid (the customer sees "payment time ran out"). */
export async function expireStaleTransfers(): Promise<{ expired: number }> {
  const { data, error } = await createServerClient().rpc("expire_stale_transfers", { p_limit: 100 })
  if (error) {
    // Before payment-expiry.sql has run there is nothing to expire.
    if (error.code === "42883" || error.code === "PGRST202") return { expired: 0 }
    throw new Error(error.message)
  }
  return { expired: ((data as unknown[]) || []).length }
}

/** Tells customers who asked to be notified that an expert now has open times, once, then removes the request. */
export async function sendSlotAlerts(): Promise<{ checked: number; sent: number }> {
  const db = createServerClient()
  const { data, error } = await db.from("expert_slot_alerts").select("user_id,expert_profile_id").limit(500)
  if (error) {
    if (error.code === "42P01" || error.code === "PGRST205") return { checked: 0, sent: 0 }
    throw new Error(error.message)
  }
  const alerts = (data as { user_id: string; expert_profile_id: string }[]) || []
  if (!alerts.length) return { checked: 0, sent: 0 }
  const available = await nextAvailableFor([...new Set(alerts.map((a) => a.expert_profile_id))])
  let sent = 0
  for (const a of alerts) {
    if (!available.has(a.expert_profile_id)) continue
    try {
      // Remove first: a failed push costs one missed notification, never repeated ones.
      const { error: delErr } = await db.from("expert_slot_alerts").delete().eq("user_id", a.user_id).eq("expert_profile_id", a.expert_profile_id)
      if (delErr) continue
      const [{ data: expert }, { data: user }] = await Promise.all([
        db.from("expert_profiles").select("display_name,slug").eq("id", a.expert_profile_id).maybeSingle(),
        db.from("users").select("preferred_language").eq("id", a.user_id).maybeSingle(),
      ])
      const lng = (user as any)?.preferred_language
      const vars = { name: (expert as any)?.display_name || "" }
      sent += await sendPushToUser(a.user_id, {
        title: tEmail("push.expert.slots.title", vars, lng),
        body: tEmail("push.expert.slots.body", vars, lng),
        data: { type: "expert", slug: (expert as any)?.slug || "" },
      }, "orders")
    } catch (e) {
      console.error("slot alert failed", (e as Error)?.message)
    }
  }
  return { checked: alerts.length, sent }
}
