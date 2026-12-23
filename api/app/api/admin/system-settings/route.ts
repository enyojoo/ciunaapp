import { adminRoute, readJson } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"

export const dynamic = "force-dynamic"

type Setting = { type: "string" | "boolean" | "number" | "json"; category: string; parse: (v: unknown) => string }

const bool: Setting["parse"] = (v) => {
  assert(v === true || v === false || v === "true" || v === "false", "SETTING_VALUE_INVALID", 422)
  return String(v)
}
const int = (min: number, max: number): Setting["parse"] => (v) => {
  const n = Number(v)
  assert(v !== "" && v !== null && Number.isInteger(n) && n >= min && n <= max, "SETTING_VALUE_INVALID", 422)
  return String(n)
}
const platform = (type: Setting["type"], parse: Setting["parse"]): Setting => ({ type, category: "platform", parse })

/** The only keys Office may write here. Home slides have their own endpoint. */
const SETTINGS: Record<string, Setting> = {
  maintenance_mode: platform("boolean", bool),
  registration_enabled: platform("boolean", bool),
  email_verification_required: platform("boolean", bool),
  base_currency: platform("string", (v) => {
    const c = String(v).toUpperCase()
    assert(/^[A-Z]{3}$/.test(c), "SETTING_VALUE_INVALID", 422)
    return c
  }),
  session_timeout: platform("number", int(1, 1440)),
  password_min_length: platform("number", int(8, 128)),
  max_login_attempts: platform("number", int(1, 100)),
  account_lockout_duration: platform("number", int(0, 1440)),
  referral_program: {
    type: "json", category: "referrals",
    parse: (v) => {
      let o: unknown = v
      if (typeof v === "string") {
        try {
          o = JSON.parse(v)
        } catch {
          assert(false, "SETTING_VALUE_INVALID", 422)
        }
      }
      assert(o && typeof o === "object" && !Array.isArray(o), "SETTING_VALUE_INVALID", 422)
      return JSON.stringify(o)
    },
  },
}

/** settings.manage. GET -> { settings: [{ key, value, data_type, category, updated_at }] } */
export const GET = adminRoute("settings.manage", async () => {
  const { data, error } = await createServerClient().from("system_settings").select("key,value,data_type,category,updated_at").in("key", Object.keys(SETTINGS))
  check(error)
  return { settings: data || [] }
})

/** PUT { settings: [{ key, value }] } -> { ok: true } */
export const PUT = adminRoute("settings.manage", async (req, admin) => {
  const b = await readJson(req)
  assert(Array.isArray(b.settings) && b.settings.length > 0 && b.settings.length <= Object.keys(SETTINGS).length, "NOTHING_TO_UPDATE", 422)
  const rows = (b.settings as { key?: string; value?: unknown }[]).map((s) => {
    const key = String(s?.key || "")
    assert(Object.hasOwn(SETTINGS, key), "SETTING_UNKNOWN", 422, { key })
    const def = SETTINGS[key]
    return { key, value: def.parse(s.value), data_type: def.type, category: def.category, is_active: true, updated_at: new Date().toISOString() }
  })
  const db = createServerClient()
  const before = await db.from("system_settings").select("key,value").in("key", rows.map((r) => r.key))
  check(before.error)
  check((await db.from("system_settings").upsert(rows, { onConflict: "key" })).error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "system_settings.updated", entityType: "system_settings", details: { before: before.data, after: rows.map((r) => ({ key: r.key, value: r.value })) } })
  return { ok: true }
})
