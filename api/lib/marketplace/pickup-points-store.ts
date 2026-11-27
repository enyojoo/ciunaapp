import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"

/** The id of the store a merchant runs. Sellers without a store (experts) have no pickup points. */
export async function storeVendorId(merchantId: string): Promise<string> {
  const { data, error } = await createServerClient().from("hub_vendors").select("id").eq("merchant_id", merchantId).maybeSingle()
  check(error)
  assert(data, "STORE_ONLY", 409)
  return String((data as { id: string }).id)
}
