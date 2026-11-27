import { type GuideOverrides, cleanGuideOverrides } from "@ciuna/shared"
import { createServerClient } from "@/lib/supabase"
import { check } from "@/lib/merchant/errors"

const KEY = "carrier_guides"

/** Office's edits to the carrier guides. Anything stored that no longer validates (a key was renamed) is dropped rather than shown. */
export async function loadGuideOverrides(): Promise<GuideOverrides> {
  const { data, error } = await createServerClient().from("marketplace_settings").select("value").eq("key", KEY).maybeSingle()
  check(error)
  const cleaned = cleanGuideOverrides((data as { value?: unknown } | null)?.value ?? {})
  return cleaned.ok ? cleaned.value : {}
}

export async function saveGuideOverrides(value: GuideOverrides): Promise<void> {
  const { error } = await createServerClient().from("marketplace_settings").upsert({ key: KEY, value, updated_at: new Date().toISOString() })
  check(error)
}
