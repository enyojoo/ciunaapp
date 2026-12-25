import { visibleListings } from "@/lib/listing-gate"
import { type NextRequest, NextResponse } from "next/server"
import { isUuidLike, normalizePublicSlug } from "@ciuna/shared"
import { createServerClient } from "@/lib/supabase"
import { safeSelect } from "@/lib/safe-select"
import { expertFields } from "@/lib/merchant/storefront"
import { withErrorHandling, createErrorResponse } from "@/lib/auth-utils"
import { EXPERT_CATALOG_JSON_CACHE_CONTROL } from "@/lib/expert-http-cache"

const PROFILE_FIELDS =
  "id, slug, display_name, headline, bio, is_published, category, main_category, image_url, capabilities, service_area, meeting_hint, rating_avg, rating_count, created_at, languages, time_zone, credentials, years_experience, is_verified, verification_tier, translations, intro_video_url"

const SERVICE_FIELDS_BASE =
  "id, title, short_description, sort_order, is_published, pricing_type, hourly_rate, hourly_currency, fixed_amount, fixed_currency, package_label, default_duration_minutes, min_session_minutes, max_session_minutes"

/** Includes fulfillment_type when the column exists (after docs/sql/expert-services-fulfillment.sql). */
const SERVICE_FIELDS_WITH_FULFILLMENT = `${SERVICE_FIELDS_BASE}, fulfillment_type, image_url`

function isMissingFulfillmentColumnError(err: { message?: string } | null): boolean {
  const m = String(err?.message || "").toLowerCase()
  if (!m.includes("fulfillment_type")) return false
  return (
    m.includes("does not exist") ||
    m.includes("schema cache") ||
    m.includes("could not find") ||
    m.includes("unknown column")
  )
}

export const GET = withErrorHandling(async (_request: NextRequest, context?: { params: Promise<{ slug: string }> }) => {
  if (!context?.params) return createErrorResponse("Missing slug", 400)
  const { slug: segment } = await context.params
  const raw = decodeURIComponent(String(segment || "").trim())
  if (!raw) return createErrorResponse("Missing slug", 400)

  const server = createServerClient()

  const { data: profileRaw, error } = await safeSelect("expert_profiles", PROFILE_FIELDS, (cols) => {
    const q = server.from("expert_profiles").select(cols).eq("is_published", true)
    return (isUuidLike(raw) ? q.eq("id", raw) : q.eq("slug", normalizePublicSlug(raw))).maybeSingle()
  }, Date.now(), ["is_verified"])
  const profile = profileRaw ? ({ rating_avg: null, rating_count: 0, ...(profileRaw as any), ...expertFields(profileRaw as any) } as any) : null

  if (error) {
    console.error("expert profile GET", error)
    return createErrorResponse("Failed to load expert", 500)
  }
  if (!profile) return createErrorResponse("Not found", 404)

  const profileId = profile.id as string

  const fetchPublishedServices = (fields: string) =>
    server
      .from("expert_services")
      .select(fields)
      .eq("expert_profile_id", profileId)
      .eq("is_published", true)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })

  let { data: services, error: sErr } = await safeSelect("expert_services.photo", SERVICE_FIELDS_WITH_FULFILLMENT, fetchPublishedServices, Date.now(), ["image_url"])

  if (sErr && isMissingFulfillmentColumnError(sErr)) {
    const retry = await fetchPublishedServices(SERVICE_FIELDS_BASE)
    sErr = retry.error
    if (!sErr) {
      services = ((retry.data as unknown as Record<string, unknown>[] | null) || []).map((row) => ({
        ...row,
        fulfillment_type: "online" as const,
      })) as unknown as typeof services
    }
  }

  if (sErr) {
    console.error("expert profile services", sErr)
    return createErrorResponse("Failed to load expert", 500)
  }

  const res = NextResponse.json({ profile, services: await visibleListings(server, "expert_services", (services || []) as unknown as object[]) })
  res.headers.set("Cache-Control", EXPERT_CATALOG_JSON_CACHE_CONTROL)
  return res
})
