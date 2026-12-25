import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase"
import { withErrorHandling, createErrorResponse } from "@/lib/auth-utils"
import { getPublishedHubVendorForLine } from "@/lib/hub-vendor-resolve"
import { loadStoreLanguages, storefrontFields } from "@/lib/merchant/storefront"
import { loadDeliveryInfo, noDelivery } from "@/lib/delivery-info"
import { loadActivePoints, toPointInfo } from "@/lib/marketplace/pickup-points"

const ALLOWED_LINES = new Set(["food", "mart"])

export const dynamic = "force-dynamic"
export const revalidate = 0

export const GET = withErrorHandling(async (request: NextRequest, context?: { params?: Promise<{ vendorSlug: string }> }) => {
  const params = context?.params ? await context.params : { vendorSlug: "" }
  const vendorSlug = params.vendorSlug
  const slug = String(vendorSlug || "").trim().toLowerCase()
  if (!slug) {
    return createErrorResponse("Missing vendor slug", 400)
  }

  const { searchParams } = new URL(request.url)
  const serviceLine = String(searchParams.get("service_line") || "").trim().toLowerCase()
  if (!ALLOWED_LINES.has(serviceLine)) {
    return createErrorResponse("Invalid or missing service_line (use food or mart)", 400)
  }

  const server = createServerClient()
  const { row: vendor, error } = await getPublishedHubVendorForLine(server, slug, serviceLine as "food" | "mart")

  if (error) {
    console.error("hub vendor by slug", error)
    return createErrorResponse("Failed to load vendor", 500)
  }
  if (!vendor?.id) {
    return createErrorResponse("Vendor not found", 404)
  }

  const [delivery, languages] = await Promise.all([loadDeliveryInfo(server, [String(vendor.id)]), loadStoreLanguages(server, vendor.merchant_id)])
  // A database without the pickup tables yet simply has no points.
  const pickupPoints = await loadActivePoints(String(vendor.id)).then((rows) => rows.map(toPointInfo)).catch(() => [])
  const res = NextResponse.json({
    vendor: {
      id: String(vendor.id),
      service_line_slug: vendor.service_line_slug != null ? String(vendor.service_line_slug) : null,
      name: String(vendor.name || ""),
      slug: String(vendor.slug || ""),
      photo_url: vendor.photo_url != null ? String(vendor.photo_url) : null,
      short_bio: vendor.short_bio != null ? String(vendor.short_bio) : null,
      location: vendor.location != null ? String(vendor.location) : null,
      pickup_location: vendor.pickup_location != null ? String(vendor.pickup_location) : null,
      pickup_hours: vendor.pickup_hours != null ? String(vendor.pickup_hours) : null,
      fulfillment_notes: vendor.fulfillment_notes != null ? String(vendor.fulfillment_notes) : null,
      pickup_points: pickupPoints,
      is_published: Boolean(vendor.is_published),
      is_verified: Boolean(vendor.is_verified),
      rating_avg: vendor.rating_avg != null ? Number(vendor.rating_avg) : null,
      rating_count: Number(vendor.rating_count) || 0,
      created_at: String(vendor.created_at || ""),
      updated_at: String(vendor.updated_at || ""),
      languages,
      ...storefrontFields(vendor),
      ...(delivery.get(String(vendor.id)) ?? noDelivery()),
    },
  })
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate")
  return res
})
