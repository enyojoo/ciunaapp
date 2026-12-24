import { createServerClient } from "@/lib/supabase"
import { signedDocumentUrl } from "@/lib/merchant/storage"

/**
 * The verification files this expert's business uploaded, with short-lived links. Null when they cannot be read, so the
 * screen never says "none uploaded" about files it could not see.
 */
export async function expertDocuments(profileId: string) {
  const db = createServerClient()
  const profile = await db.from("expert_profiles").select("merchant_id").eq("id", profileId).maybeSingle()
  if (profile.error) return null
  const merchantId = (profile.data as any)?.merchant_id
  if (!merchantId) return []
  const docs = await db.from("merchant_documents").select("id,kind,file_name,file_path,status,created_at").eq("merchant_id", merchantId).order("created_at", { ascending: false })
  if (docs.error) return null
  return Promise.all(((docs.data || []) as any[]).map(async (d) => ({ id: d.id, kind: d.kind, file_name: d.file_name, status: d.status, created_at: d.created_at, url: await signedDocumentUrl(d.file_path).catch(() => null) })))
}
