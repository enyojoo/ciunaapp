import { adminRoute, readJson } from "@/lib/merchant/http"
import { adminCan } from "@/lib/admin-roles"
import { createServerClient } from "@/lib/supabase"
import { assert, check, MerchantError } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { mapSupportError, markRead, transferRef } from "@/lib/support"
import { attachmentsByMessage } from "@/lib/support-attachments"

export const dynamic = "force-dynamic"

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Who is writing: verification, their latest orders and earlier requests. A part that cannot be read is left out. */
async function customerContext(db: ReturnType<typeof createServerClient>, userId: string, requestId: string, role: string) {
  const [user, orders, requests] = await Promise.all([
    adminCan(role, "users.read") ? db.from("users").select("kyc_status").eq("id", userId).maybeSingle() : null,
    db.from("marketplace_orders").select("id,public_id,line,payment_state,fulfillment_state,created_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(5),
    db.from("support_requests").select("id,public_id,subject,status,last_message_at").eq("user_id", userId).neq("id", requestId).order("last_message_at", { ascending: false }).limit(5),
  ])
  return {
    verification: user && !user.error ? ((user.data as { kyc_status?: string } | null)?.kyc_status ?? "not_started") : null,
    orders: orders.error ? null : orders.data,
    requests: requests.error ? null : requests.data,
  }
}

/** One request with its thread and the customer's details. Opening it clears the staff unread count. */
export const GET = adminRoute("support.read", async (_req, admin, params) => {
  const id = String(params.id)
  assert(UUID.test(id), "SUPPORT_NOT_FOUND", 404)
  const db = createServerClient()
  const { data: request, error } = await db
    .from("support_requests")
    .select("id,public_id,user_id,topic,subject,status,order_id,assigned_to,agent_unread,created_at,resolved_at,users!support_requests_user_id_fkey(first_name,last_name,email)")
    .eq("id", id)
    .maybeSingle()
  check(error)
  if (!request) throw new MerchantError("SUPPORT_NOT_FOUND", 404)
  const { data: messages, error: mErr } = await db.from("support_messages").select("id,sender_kind,sender_id,body,created_at").eq("request_id", id).order("id", { ascending: true }).limit(500)
  check(mErr)
  const photos = await attachmentsByMessage(id)
  await markRead(id, "agent")
  const { users, user_id, ...rest } = request as any
  const context = await customerContext(db, user_id, id, admin.role)
  const u = Array.isArray(users) ? users[0] : users
  return { context, request: { ...rest, transaction_ref: await transferRef(id), customer: { name: [u?.first_name, u?.last_name].filter(Boolean).join(" ") || null, email: u?.email ?? null } }, messages: (messages || []).map((m: any) => ({ ...m, attachments: photos[Number(m.id)] || [] })) }
})

/** { assignTo: "me" | null } assigns or clears the assignee; { status: "resolved" } resolves with a system line. */
export const PATCH = adminRoute("support.manage", async (req, admin, params) => {
  const id = String(params.id)
  assert(UUID.test(id), "SUPPORT_NOT_FOUND", 404)
  const body = await readJson(req)
  const db = createServerClient()
  if ("assignTo" in body) {
    const { error } = await db.from("support_requests").update({ assigned_to: body.assignTo === "me" ? admin.id : null, updated_at: new Date().toISOString() }).eq("id", id)
    check(error)
    await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "support.assigned", entityType: "support_request", entityId: id, details: { to: body.assignTo === "me" ? admin.id : null } })
  }
  if (body.status === "resolved") {
    const { error } = await db.rpc("support_resolve", { p_request: id, p_agent: admin.id })
    if (error) mapSupportError(error)
    await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "support.resolved", entityType: "support_request", entityId: id })
  }
  return { ok: true }
})
