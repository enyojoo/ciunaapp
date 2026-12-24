import { createServerClient } from "@/lib/supabase"
import { getClientIp } from "@/lib/request-client-meta"

/** Where a staff action came from, for the Office audit log. Nothing outside a request (jobs, tests). */
async function requestIp(): Promise<string | null> {
  try {
    const { headers } = await import("next/headers")
    const ip = getClientIp({ headers: await headers() } as unknown as Request)
    return ip === "unknown" ? null : ip
  } catch {
    return null
  }
}

export async function audit(entry: {
  actorKind: "admin" | "merchant" | "system"
  actorId?: string | null
  actorRole?: string | null
  merchantId?: string | null
  action: string
  entityType: string
  entityId?: string | null
  details?: Record<string, unknown>
}) {
  const ip = entry.actorKind === "admin" ? await requestIp() : null
  const { error } = await createServerClient().from("audit_log").insert({
    actor_kind: entry.actorKind,
    actor_id: entry.actorId ?? null,
    actor_role: entry.actorRole ?? null,
    merchant_id: entry.merchantId ?? null,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId ?? null,
    details: ip ? { ...(entry.details ?? {}), ip } : (entry.details ?? {}),
  })
  // Auditing must never take down the action it records, but a failure must be loud.
  if (error) console.error("AUDIT_WRITE_FAILED", entry.action, error.message)
}
