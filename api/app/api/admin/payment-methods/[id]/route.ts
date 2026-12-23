import { adminRoute, readJson } from "@/lib/merchant/http"
import { submitChange } from "@/lib/office/changes"

/** PATCH any payment method fields, including status and is_default. DELETE removes it. (rates.manage) */
export const PATCH = adminRoute("rates.manage", async (req, admin, params) => submitChange(admin, "payment_method.update", { ...(await readJson(req)), id: params.id }))

export const DELETE = adminRoute("rates.manage", async (_req, admin, params) => submitChange(admin, "payment_method.delete", { id: params.id }))
