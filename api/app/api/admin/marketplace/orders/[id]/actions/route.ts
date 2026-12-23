import { marketplaceRoute } from "@/lib/marketplace/http"
import { getOrder, transition, assert } from "@/lib/marketplace/service"
import { recordEarningForOrder, snapshotOrderFee } from "@/lib/merchant/money"
import { audit } from "@/lib/merchant/audit"
import { createRefundService } from "@/lib/marketplace/refunds"
import { adminCanLegacy } from "@/lib/admin-roles"
import { AdminForbiddenError } from "@/lib/admin-auth-utils"
export const POST = marketplaceRoute(async (request, ctx, user) => {
  const order = await getOrder(ctx.params.id, undefined, true),
    body = await request.json()
  assert(
    [
      "accept",
      "start",
      "fulfill",
      "cancel",
      "refund",
      "restock",
      "reacquire",
      "assign",
      "paid",
      "failed",
    ].includes(body.action),
    "INVALID_ACTION",
    400,
  )
  // Recording money as returned is a finance task.
  if (body.action === "refund" && !adminCanLegacy(user.role, "finance.manage")) throw new AdminForbiddenError("finance.manage")
  if (["paid", "failed"].includes(body.action))
    assert(
      order.attempts.some((a) => a.id === body.attemptId && a.rail === "manual"),
      "MANUAL_ATTEMPT_REQUIRED",
      400,
    )
  if (body.action === "paid")
    assert(
      body.amount === order.snapshot.totals.total &&
        body.currency === order.snapshot.totals.payCurrency &&
        String(body.reference || "").trim(),
      "PAYMENT_MISMATCH",
      400,
    )
  // `viaProvider` sends the money back through YooKassa (when enabled) instead of recording a manual return.
  let providerRefund: { state: string; providerRefundId: string | null } | undefined
  if (body.action === "refund" && body.viaProvider === true) providerRefund = await createRefundService()(order.id, String(body.refundId), user.id)
  else await transition(order.id, body.action, user.id, body)
  await audit({
    actorKind: "admin", actorId: user.id, actorRole: user.role, action: `order.${body.action}`, entityType: "marketplace_order", entityId: order.id,
    details: { publicId: order.public_id, reason: body.reason ?? null, amount: body.amount ?? null, currency: body.currency ?? null, reference: body.reference ?? null, attemptId: body.attemptId ?? null, refundId: body.refundId ?? null, providerRefund: providerRefund ?? null },
  })
  if (body.action === "accept") await snapshotOrderFee(order.id)
  if (body.action === "fulfill") await recordEarningForOrder(order.id)
  return { order: await getOrder(order.id, undefined, true), ...(providerRefund ? { providerRefund } : {}) }
}, true)
