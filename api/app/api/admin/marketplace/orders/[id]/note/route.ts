import { marketplaceRoute } from "@/lib/marketplace/http"
import { assert, callOrderFunction, validId } from "@/lib/marketplace/service"
import { audit } from "@/lib/merchant/audit"

/** Adds an internal note to an order (body {text}). The buyer and the seller never see it; Office sees it in the order timeline. */
export const POST = marketplaceRoute(async (request, context, admin) => {
  const id = String(context.params.id)
  validId(id)
  const body = await request.json()
  const text = String(body?.text ?? "").trim()
  assert(text.length > 0, "NOTE_REQUIRED", 422)
  assert(text.length <= 1000, "NOTE_TOO_LONG", 422)
  await callOrderFunction("marketplace_add_note", { p_order: id, p_actor: admin.id, p_text: text })
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "order.note_added", entityType: "marketplace_order", entityId: id, details: { length: text.length } })
  return { ok: true }
}, true)
