import { adminRoute, readJson } from "@/lib/merchant/http"
import { submitChange } from "@/lib/office/changes"

/** PATCH { status?, can_send?, can_receive?, name?, symbol?, flag_svg?, receive_completion_timer_seconds? } ; DELETE also removes its rates. (rates.manage) */
export const PATCH = adminRoute("rates.manage", async (req, admin, params) => submitChange(admin, "currency.update", { ...(await readJson(req)), id: params.id }))

export const DELETE = adminRoute("rates.manage", async (_req, admin, params) => submitChange(admin, "currency.delete", { id: params.id }))
