import { submitChange } from "@/lib/office/changes"
import { MerchantError } from "@/lib/merchant/errors"
import { type NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase"
import { requireAdmin, AdminForbiddenError } from "@/lib/admin-auth-utils"

export async function GET(request: NextRequest) {
  try {
    const user = await requireAdmin(request)

    const serverClient = createServerClient()
    const { data, error } = await serverClient
      .from("currencies")
      .select("*")
      .order("code", { ascending: true })

    if (error) throw error

    return NextResponse.json({ currencies: data || [] })
  } catch (error) {
    if (error instanceof AdminForbiddenError) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Error loading currencies:", error)
    return NextResponse.json({ error: "Failed to load currencies" }, { status: 500 })
  }
}

function failure(error: unknown, message: string) {
  if (error instanceof AdminForbiddenError) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
  if (error instanceof MerchantError && error.status < 500) return NextResponse.json({ error: error.code, errorCode: error.code }, { status: error.status })
  console.error(message, error)
  return NextResponse.json({ error: message }, { status: 500 })
}

/** POST { code, name, symbol, flag_svg?, status?, can_send?, can_receive? } -> { currency } or { pendingApproval, requestId } */
export async function POST(request: NextRequest) {
  try {
    const admin = await requireAdmin(request)
    return NextResponse.json(await submitChange(admin, "currency.create", await request.json()))
  } catch (error) {
    return failure(error, "Failed to add currency")
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const admin = await requireAdmin(request)
    const code = new URL(request.url).searchParams.get("code")
    if (!code) return NextResponse.json({ error: "Currency code is required" }, { status: 400 })
    return NextResponse.json(await submitChange(admin, "currency.delete", { code }))
  } catch (error) {
    return failure(error, "Failed to delete currency")
  }
}
