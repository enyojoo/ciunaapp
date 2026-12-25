import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase"
import { requireAdmin, AdminForbiddenError } from "@/lib/admin-auth-utils"
import { buildExpertServiceRow, isMissingServicePhoto, servicePhotoPatch } from "@/lib/expert-admin-validation"

const PHOTO_NOT_READY = "Service photos need supabase/deploy/service-photos.sql to run first."

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(request)
    const { id: profileId } = await params
    if (!profileId) return NextResponse.json({ error: "Missing profile id" }, { status: 400 })
    const server = createServerClient()
    const { data: prof, error: pe } = await server
      .from("expert_profiles")
      .select("id")
      .eq("id", profileId)
      .maybeSingle()
    if (pe || !prof) return NextResponse.json({ error: "Profile not found" }, { status: 404 })
    const { data, error } = await server
      .from("expert_services")
      .select("*")
      .eq("expert_profile_id", profileId)
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: true })
    if (error) throw error
    return NextResponse.json({ services: data || [] })
  } catch (e) {
    if (e instanceof AdminForbiddenError) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("admin expert services GET", e)
    const status = e instanceof Error && e.message === "Unauthorized" ? 401 : 500
    return NextResponse.json({ error: "Failed to load services" }, { status })
  }
}

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireAdmin(request)
    const { id: profileId } = await params
    if (!profileId) return NextResponse.json({ error: "Missing profile id" }, { status: 400 })
    const body = await request.json().catch(() => ({}))
    const server = createServerClient()
    const { data: prof, error: pe } = await server
      .from("expert_profiles")
      .select("id")
      .eq("id", profileId)
      .maybeSingle()
    if (pe || !prof) return NextResponse.json({ error: "Profile not found" }, { status: 404 })

    const built = buildExpertServiceRow(body as Record<string, unknown>)
    if (built.error) return NextResponse.json({ error: built.error }, { status: 400 })

    const photo = servicePhotoPatch(body, null)
    if (photo.error) return NextResponse.json({ error: photo.error }, { status: 400 })

    const row = { ...built.row, ...photo.patch, expert_profile_id: profileId }
    const { data, error } = await server.from("expert_services").insert(row).select("*").single()
    if (isMissingServicePhoto(error)) return NextResponse.json({ error: PHOTO_NOT_READY }, { status: 409 })
    if (error) throw error
    return NextResponse.json({ service: data })
  } catch (e) {
    if (e instanceof AdminForbiddenError) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("admin expert services POST", e)
    const status = e instanceof Error && e.message === "Unauthorized" ? 401 : 500
    return NextResponse.json({ error: "Failed to create service" }, { status })
  }
}
