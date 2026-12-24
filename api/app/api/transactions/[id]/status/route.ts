// Transaction status update API endpoint

import { NextRequest, NextResponse } from "next/server"
import { transactionStatusService } from "@/lib/transaction-status-service"
import { requireUser } from "@/lib/auth-utils"
import { createServerClient } from "@/lib/supabase"
import { closeIfPaymentWindowEnded } from "@/lib/expire-transfer"

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireUser(request)
    const { id: transactionId } = await params

    const transaction = await transactionStatusService.getTransaction(transactionId)

    if (!transaction) {
      return NextResponse.json({ error: "Transaction not found" }, { status: 404 })
    }

    // Check if user owns this transaction
    if (transaction.user_id !== user.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 })
    }

    const current = await closeIfPaymentWindowEnded(createServerClient(), transaction as { id?: string; status?: string; payment_expires_at?: string | null; gateway_status?: string | null })

    // The times each status was reached (transfer-events.sql). Empty before that file has run.
    let events: { status: string; created_at: string }[] = []
    try {
      const { data } = await createServerClient().from("transfer_events").select("status,created_at").eq("transaction_id", (transaction as any).id).order("id", { ascending: true })
      events = (data as any[]) || []
    } catch {
      events = []
    }
    return NextResponse.json({ transaction: { ...transaction, ...current, events } })
  } catch (error) {
    console.error("Error fetching transaction status:", error)
    return NextResponse.json({ 
      error: "Failed to fetch transaction status" 
    }, { status: 500 })
  }
}

// No PATCH here on purpose: a customer must never set their own transfer's status. It moves through payment
// confirmation and Office (api/app/api/admin/transactions).
