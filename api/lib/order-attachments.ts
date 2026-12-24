import { createServerClient } from "@/lib/supabase"
import { MerchantError } from "@/lib/merchant/errors"

const BUCKET = "order-attachments"
const MAX_BYTES = 8 * 1024 * 1024
const MIME_EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }
const db = () => createServerClient()

export type ChatPhoto = { id: string; url: string }

/** False until customer-screens.sql has run, so the app can hide Add photos instead of failing. */
export async function chatPhotosEnabled(): Promise<boolean> {
  const { error } = await db().from("order_attachments").select("id").limit(1)
  return !error
}

/** Stores one photo for an order's chat, not yet attached to a message. */
export async function uploadChatPhoto(userId: string, orderId: string, file: File): Promise<{ id: string }> {
  if (!(await chatPhotosEnabled())) throw new MerchantError("ATTACHMENTS_UNAVAILABLE", 503)
  const mime = (file.type || "").toLowerCase()
  if (!MIME_EXT[mime]) throw new MerchantError("ATTACHMENT_TYPE_INVALID", 400)
  if (file.size < 1 || file.size > MAX_BYTES) throw new MerchantError("ATTACHMENT_TOO_LARGE", 400)
  const { count } = await db().from("order_attachments").select("id", { head: true, count: "exact" }).eq("user_id", userId).is("message_id", null)
  if ((count ?? 0) >= 12) throw new MerchantError("ATTACHMENT_TOO_MANY", 429)
  const path = `${orderId}/${crypto.randomUUID()}.${MIME_EXT[mime]}`
  const up = await db().storage.from(BUCKET).upload(path, Buffer.from(await file.arrayBuffer()), { contentType: mime, upsert: false })
  if (up.error) {
    console.error("chat photo upload", up.error.message)
    throw new MerchantError("ATTACHMENT_UPLOAD_FAILED", 500)
  }
  const { data, error } = await db().from("order_attachments").insert({ user_id: userId, order_id: orderId, path, mime, bytes: file.size }).select("id").single()
  if (error || !data) {
    await db().storage.from(BUCKET).remove([path])
    throw new MerchantError("ATTACHMENT_UPLOAD_FAILED", 500)
  }
  return { id: String(data.id) }
}

/** Before sending: every id must be the customer's own unsent photo for this order, so no message goes without its photos. */
export async function assertUnsentPhotos(userId: string, orderId: string, ids: string[]) {
  if (!ids.length) return
  const { data } = await db().from("order_attachments").select("id").in("id", ids).eq("user_id", userId).eq("order_id", orderId).is("message_id", null)
  if ((data || []).length !== ids.length) throw new MerchantError("ATTACHMENT_INVALID", 400)
}

export async function linkChatPhotos(userId: string, orderId: string, messageId: number, ids: string[]) {
  if (!ids.length) return
  const { error } = await db().from("order_attachments").update({ message_id: messageId }).in("id", ids).eq("user_id", userId).eq("order_id", orderId).is("message_id", null)
  if (error) console.error("chat photo link", error.message)
}

/** Photos by message id, with links that work for an hour. Empty before the table exists, and never breaks the thread. */
export async function photosForMessages(messageIds: number[]): Promise<Record<number, ChatPhoto[]>> {
  const out: Record<number, ChatPhoto[]> = {}
  if (!messageIds.length) return out
  try {
    const { data, error } = await db().from("order_attachments").select("id,message_id,path").in("message_id", messageIds).order("created_at", { ascending: true })
    if (error || !data?.length) return out
    const signed = await db().storage.from(BUCKET).createSignedUrls(data.map((r) => r.path), 3600)
    const urls = new Map((signed.data || []).map((s) => [s.path, s.signedUrl]))
    for (const r of data) {
      const url = urls.get(r.path)
      if (url) (out[Number(r.message_id)] ||= []).push({ id: String(r.id), url })
    }
  } catch (e) {
    console.error("chat photos", e instanceof Error ? e.message : e)
  }
  return out
}
