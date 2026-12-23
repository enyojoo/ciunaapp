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
      .from("exchange_rates")
      .select("*")
      .order("created_at", { ascending: false })

    if (error) throw error

    return NextResponse.json({ exchangeRates: data || [] })
  } catch (error) {
    if (error instanceof AdminForbiddenError) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    console.error("Error loading exchange rates:", error)
    return NextResponse.json({ error: "Failed to load exchange rates" }, { status: 500 })
  }
}

/** PUT { rates: [{ from_currency, to_currency, rate?, fee_type?, fee_amount?, min_amount?, max_amount?, ...limits, status?, metadata? }] } -> { success, rates } or { pendingApproval, requestId } */
export async function PUT(request: NextRequest) {
  try {
    const admin = await requireAdmin(request)
    const { rates } = await request.json()
    return NextResponse.json(await submitChange(admin, "exchange_rates.upsert", { rates }))
  } catch (error) {
    if (error instanceof AdminForbiddenError) return NextResponse.json({ error: "Forbidden" }, { status: 403 })
    if (error instanceof MerchantError && error.status < 500) return NextResponse.json({ error: error.code, errorCode: error.code }, { status: error.status })
    console.error("Error updating exchange rates:", error)
    return NextResponse.json({ error: "Failed to update exchange rates" }, { status: 500 })
  }
}
