import { createServerClient } from "@/lib/supabase"
import { MerchantError } from "@/lib/merchant/errors"

const BUCKET = "support-attachments"
const MAX_BYTES = 8 * 1024 * 1024
export const MAX_PER_MESSAGE = 3
const MIME_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const db = () => createServerClient()

/** False until support-attachments.sql has run, so the app can hide Add photos instead of failing. */
export async function attachmentsEnabled(): Promise<boolean> {
  // A plain read, not a HEAD request: a missing table must show up as an error.
  const { error } = await db().from("support_attachments").select("id").limit(1)
  return !error
}

/** Stores one photo, not yet attached to a message. Returns its id. */
export async function uploadAttachment(userId: string, file: File): Promise<{ id: string }> {
  if (!(await attachmentsEnabled())) throw new MerchantError("ATTACHMENTS_UNAVAILABLE", 503)
  const mime = (file.type || "").toLowerCase()
  if (!MIME_EXT[mime]) throw new MerchantError("ATTACHMENT_TYPE_INVALID", 400)
  if (file.size < 1 || file.size > MAX_BYTES) throw new MerchantError("ATTACHMENT_TOO_LARGE", 400)
  // A customer can keep at most a few unsent photos around.
  const { count } = await db().from("support_attachments").select("id", { head: true, count: "exact" }).eq("user_id", userId).is("message_id", null)
  if ((count ?? 0) >= 12) throw new MerchantError("ATTACHMENT_TOO_MANY", 429)
  const path = `${userId}/${crypto.randomUUID()}.${MIME_EXT[mime]}`
  const bytes = Buffer.from(await file.arrayBuffer())
  const up = await db().storage.from(BUCKET).upload(path, bytes, { contentType: mime, upsert: false })
  if (up.error) {
    console.error("support attachment upload", up.error.message)
    throw new MerchantError("ATTACHMENT_UPLOAD_FAILED", 500)
  }
  const { data, error } = await db().from("support_attachments").insert({ user_id: userId, path, mime, bytes: file.size }).select("id").single()
  if (error || !data) {
    await db().storage.from(BUCKET).remove([path])
    throw new MerchantError("ATTACHMENT_UPLOAD_FAILED", 500)
  }
  return { id: String(data.id) }
}

/** Reads and checks `attachmentIds` from a request body: at most three ids, each a uuid. */
export function parseAttachmentIds(raw: unknown): string[] {
  if (raw == null) return []
  if (!Array.isArray(raw) || raw.length > MAX_PER_MESSAGE) throw new MerchantError("ATTACHMENT_TOO_MANY", 400)
  const ids = raw.map(String)
  if (ids.some((i) => !UUID.test(i))) throw new MerchantError("ATTACHMENT_INVALID", 400)
  return [...new Set(ids)]
}

/** Attaches the customer's own unsent photos to the message that was just sent. */
export async function linkAttachments(userId: string, requestId: string, messageId: number, ids: string[]) {
  if (!ids.length) return
  const { data, error } = await db()
    .from("support_attachments")
    .update({ request_id: requestId, message_id: messageId })
    .in("id", ids)
    .eq("user_id", userId)
    .is("message_id", null)
    .select("id")
  if (error || (data || []).length !== ids.length) throw new MerchantError("ATTACHMENT_INVALID", 400)
}

/** The first message of a request (where photos sent with the request go). */
export async function firstMessageId(requestId: string): Promise<number> {
  const { data } = await db().from("support_messages").select("id").eq("request_id", requestId).order("id", { ascending: true }).limit(1).maybeSingle()
  return Number(data?.id)
}

export type MessageAttachment = { id: string; url: string; mime: string }

/** Photos of a request's messages, with links that work for an hour, grouped by message id. */
export async function attachmentsByMessage(requestId: string): Promise<Record<number, MessageAttachment[]>> {
  const { data, error } = await db().from("support_attachments").select("id,message_id,path,mime").eq("request_id", requestId).not("message_id", "is", null).order("created_at", { ascending: true })
  if (error || !data?.length) return {}
  const signed = await db().storage.from(BUCKET).createSignedUrls(data.map((r) => r.path), 3600)
  const urlByPath = new Map((signed.data || []).map((s) => [s.path, s.signedUrl]))
  const out: Record<number, MessageAttachment[]> = {}
  for (const r of data) {
    const url = urlByPath.get(r.path)
    if (!url) continue
    ;(out[Number(r.message_id)] ||= []).push({ id: String(r.id), url, mime: String(r.mime) })
  }
  return out
}
