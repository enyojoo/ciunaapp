import { NextRequest, NextResponse } from "next/server"
import { createServerClient } from "@/lib/supabase"
import { isBitbankerConfigured } from "@/lib/bitbanker/config"
import { verifyBitbankerWebhook } from "@/lib/bitbanker/webhook-verify"
import { insertWebhookInbox } from "@/lib/bitbanker/db"
import { reconcileInvoice } from "@/lib/bitbanker/reconcile-payment"

/**
 * Invoice webhook. 2xx tells Bitbanker to stop retrying, so it is returned only when the body was handled (or is a harmless
 * duplicate). A processing failure returns 500: Bitbanker sends the same body again and the inbox lets it through again.
 */
export async function POST(request: NextRequest) {
  if (!isBitbankerConfigured()) {
    return NextResponse.json({ ok: true })
  }

  let payload: Record<string, unknown>
  try {
    payload = (await request.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json({ ok: true })
  }

  if (!verifyBitbankerWebhook(payload)) {
    console.warn("bitbanker payments webhook: missing or invalid signature")
    return NextResponse.json({ error: "invalid signature" }, { status: 401 })
  }

  const admin = createServerClient()
  let inbox: { id: string; duplicate: boolean }
  try {
    inbox = await insertWebhookInbox(admin, "payments", payload)
  } catch (e) {
    console.error("bitbanker payments webhook inbox error", e)
    return NextResponse.json({ error: "temporary failure" }, { status: 500 })
  }
  if (inbox.duplicate) return NextResponse.json({ ok: true })

  try {
    await reconcileInvoice(admin, payload)
    await admin.from("bitbanker_webhook_inbox").update({ processed_at: new Date().toISOString(), processing_error: null }).eq("id", inbox.id)
    return NextResponse.json({ ok: true })
  } catch (e) {
    console.error("bitbanker payments webhook processing error", e)
    await admin.from("bitbanker_webhook_inbox").update({ processing_error: String(e).slice(0, 500) }).eq("id", inbox.id)
    return NextResponse.json({ error: "processing failed, retry" }, { status: 500 })
  }
}
