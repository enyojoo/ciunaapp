import { authedRoute, readJson } from "@/lib/merchant/http"
import { assert } from "@/lib/merchant/errors"
import { isUuid } from "@/lib/merchant/office"
import { deleteAddress, updateAddress } from "@/lib/account/addresses"

export const dynamic = "force-dynamic"

/** Change a saved address; only the fields sent are written. -> { address } */
export const PATCH = authedRoute(async (req, user, params) => {
  assert(isUuid(params.id), "ADDRESS_NOT_FOUND", 404)
  return { address: await updateAddress(user.id, params.id, await readJson(req)) }
})

export const DELETE = authedRoute(async (_req, user, params) => {
  assert(isUuid(params.id), "ADDRESS_NOT_FOUND", 404)
  await deleteAddress(user.id, params.id)
  return { ok: true }
})
