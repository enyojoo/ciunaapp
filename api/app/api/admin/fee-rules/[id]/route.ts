import { adminRoute } from "@/lib/merchant/http"
import { submitChange } from "@/lib/office/changes"

/** Fees are snapshotted onto orders at acceptance, so deleting a rule never rewrites history. */
export const DELETE = adminRoute("fees.manage", async (_req, admin, params) => submitChange(admin, "fee_rule.delete", { id: params.id }))
