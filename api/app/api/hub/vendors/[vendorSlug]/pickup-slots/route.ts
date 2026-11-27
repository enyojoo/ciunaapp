import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase"
import { withErrorHandling, createErrorResponse } from "@/lib/auth-utils"
import { getPublishedHubVendorForLine } from "@/lib/hub-vendor-resolve"
import { bookedBySlot, loadActivePoints, toPointInfo, toSlotSettings } from "@/lib/marketplace/pickup-points"
import { slotsFor } from "@/lib/marketplace/pickup-slots"

export const dynamic = "force-dynamic"
export const revalidate = 0

/**
 * GET ?service_line=food|mart&point=<id>: the bookable slots of one pickup point for the next few days, with full ones marked.
 * Availability is advice for the picker; the place that counts is the order itself (SLOT_FULL).
 */
export const GET = withErrorHandling(async (request: NextRequest, context?: { params?: Promise<{ vendorSlug: string }> }) => {
  const params = context?.params ? await context.params : { vendorSlug: "" }
  const slug = String(params.vendorSlug || "").trim().toLowerCase()
  const sp = new URL(request.url).searchParams
  const line = String(sp.get("service_line") || "").trim().toLowerCase()
  const pointId = String(sp.get("point") || "").trim()
  if (!slug || (line !== "food" && line !== "mart")) return createErrorResponse("Invalid vendor or service_line", 400)

  const { row: vendor, error } = await getPublishedHubVendorForLine(createServerClient(), slug, line)
  if (error) return createErrorResponse("Failed to load vendor", 500)
  if (!vendor?.id) return createErrorResponse("Vendor not found", 404)

  const points = await loadActivePoints(String(vendor.id))
  const point = pointId ? points.find((p) => p.id === pointId) : points.length === 1 ? points[0] : undefined
  if (!point) return createErrorResponse("Pickup point not found", 404)

  const now = Date.now()
  const settings = toSlotSettings(point)
  const horizon = new Date(now + (point.days_ahead + 1) * 86400000).toISOString()
  const booked = await bookedBySlot(point.id, new Date(now).toISOString(), horizon, now)
  const res = NextResponse.json({ point: toPointInfo(point), timeZone: point.time_zone, slots: slotsFor(settings, now, booked) })
  res.headers.set("Cache-Control", "no-store, no-cache, must-revalidate")
  return res
})
