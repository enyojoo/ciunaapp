import { authedRoute } from "@/lib/merchant/http"
import { MerchantError } from "@/lib/merchant/errors"
import { LIMITS, rateLimit } from "@/lib/rate-limit"
import { attachmentsEnabled, uploadAttachment } from "@/lib/support-attachments"

export const dynamic = "force-dynamic"

/** { enabled }: whether photos can be added to a request (false until support-attachments.sql has run). */
export const GET = authedRoute(async () => ({ enabled: await attachmentsEnabled() }))

/** Upload one photo (multipart field `file`: JPEG, PNG or WebP up to 8 MB). Returns { id } to send with the message. */
export const POST = authedRoute(async (req, user) => {
  if (!(await rateLimit(`support-photo:${user.id}`, LIMITS.support.limit, LIMITS.support.windowSeconds))) throw new MerchantError("RATE_LIMITED", 429)
  const type = req.headers.get("content-type") || ""
  if (type.includes("application/json")) {
    // The phone sends the photo as base64 JSON (multipart uploads from React Native are unreliable).
    const { imageBase64, mimeType } = (await req.json().catch(() => ({}))) as { imageBase64?: string; mimeType?: string }
    if (typeof imageBase64 !== "string" || !imageBase64 || imageBase64.length > 12_000_000) throw new MerchantError("ATTACHMENT_TOO_LARGE", 400)
    return uploadAttachment(user.id, new File([Buffer.from(imageBase64, "base64")], "photo", { type: String(mimeType || "") }))
  }
  const file = (await req.formData()).get("file")
  if (!(file instanceof File)) throw new MerchantError("ATTACHMENT_INVALID", 400)
  return uploadAttachment(user.id, file)
})
