import { adminRoute, readJson } from "@/lib/merchant/http"
import { MerchantError, assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"
import { createServerClient } from "@/lib/supabase"
import { isMissingSchemaError } from "@/lib/safe-select"
import { adminCan, type AdminPermission } from "@/lib/admin-roles"
import { staffNames } from "@/lib/office/staff"

export const dynamic = "force-dynamic"

/** Who may read and who may add, per kind of record. */
const ACCESS: Record<string, { read: AdminPermission; write: AdminPermission }> = {
  kyc: { read: "users.read", write: "users.manage" },
  transaction: { read: "merchants.read", write: "transactions.manage" },
  payout: { read: "finance.manage", write: "finance.manage" },
}

function target(type: unknown, id: unknown, role: string, mode: "read" | "write") {
  const entityType = String(type || "")
  const entityId = String(id || "").trim()
  assert(Object.hasOwn(ACCESS, entityType) && entityId.length > 0 && entityId.length <= 80, "INVALID_REQUEST", 400)
  const permission = ACCESS[entityType]![mode]
  if (!adminCan(role, permission)) throw new MerchantError("FORBIDDEN", 403, { permission })
  return { entityType, entityId }
}

/** Internal staff notes, oldest first. ?entity_type=kyc|transaction|payout&entity_id= */
export const GET = adminRoute("merchants.read", async (req, admin) => {
  const sp = new URL(req.url).searchParams
  const { entityType, entityId } = target(sp.get("entity_type"), sp.get("entity_id"), admin.role, "read")
  const db = createServerClient()
  const { data, error } = await db.from("office_notes").select("id,body,author_id,created_at").eq("entity_type", entityType).eq("entity_id", entityId).order("created_at").limit(200)
  if (error && isMissingSchemaError(error)) return { available: false, notes: [] }
  check(error)
  const names = await staffNames(db, (data || []).map((n: any) => n.author_id))
  return { available: true, notes: (data || []).map((n: any) => ({ id: n.id, body: n.body, created_at: n.created_at, author: names[n.author_id] ?? null })) }
})

/** Body: { entity_type, entity_id, body }. */
export const POST = adminRoute("merchants.read", async (req, admin) => {
  const input = await readJson(req)
  const { entityType, entityId } = target(input.entity_type, input.entity_id, admin.role, "write")
  const body = String(input.body || "").trim()
  assert(body.length > 0 && body.length <= 2000, "NOTE_REQUIRED", 422)
  const { data, error } = await createServerClient().from("office_notes").insert({ entity_type: entityType, entity_id: entityId, body, author_id: admin.id }).select("id").single()
  if (error && isMissingSchemaError(error)) throw new MerchantError("FEATURE_NOT_ENABLED", 503)
  check(error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "note.added", entityType: "office_note", entityId: String(data!.id), details: { on: entityType, record: entityId } })
  return { ok: true }
})
