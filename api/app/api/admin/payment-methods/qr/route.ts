import { PAYMENT_QR_CODES_BUCKET } from "@ciuna/shared"
import { adminRoute } from "@/lib/merchant/http"
import { createServerClient } from "@/lib/supabase"
import { assert, check } from "@/lib/merchant/errors"
import { audit } from "@/lib/merchant/audit"

const TYPES: Record<string, string> = { "image/svg+xml": "svg", "image/png": "png", "image/jpeg": "jpg" }

/**
 * Upload a QR image (rates.manage). multipart/form-data, field "file" (SVG, PNG or JPEG, up to 5 MB) -> { url }.
 * The image is only used once the URL is saved on a payment method.
 */
export const POST = adminRoute("rates.manage", async (req, admin) => {
  const file = (await req.formData()).get("file")
  assert(file instanceof File, "FILE_REQUIRED")
  const ext = TYPES[file.type]
  assert(ext, "FILE_TYPE_INVALID", 422)
  assert(file.size > 0 && file.size <= 5 * 1024 * 1024, "FILE_TOO_LARGE", 422)
  const bucket = createServerClient().storage.from(PAYMENT_QR_CODES_BUCKET)
  const path = `qr-codes/qr_${crypto.randomUUID()}.${ext}`
  const up = await bucket.upload(path, file, { contentType: file.type, cacheControl: "3600", upsert: false })
  check(up.error)
  await audit({ actorKind: "admin", actorId: admin.id, actorRole: admin.role, action: "payment_method.qr_uploaded", entityType: "payment_method", details: { path } })
  return { url: bucket.getPublicUrl(path).data.publicUrl }
})
