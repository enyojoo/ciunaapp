import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2"
import { resolveSellerUrl } from "@ciuna/shared"
import { createServerClient } from "@/lib/supabase"
import { zoneForCountry, renderAlert, type AlertKind } from "./notify-messages"

const db = () => createServerClient()

export interface Senders {
  email: (to: string, subject: string, html: string, text: string) => Promise<void>
}

let ses: SESv2Client | null = null
export const defaultSenders: Senders = {
  async email(to, subject, html, text) {
    const region = process.env.SES_REGION
    if (!region) throw new Error("SES_NOT_CONFIGURED")
    ses = ses ?? new SESv2Client({ region })
    const from = `${process.env.SES_FROM_NAME || "Ciuna"} <${process.env.SES_FROM_EMAIL || "hello@ciuna.com"}>`
    await ses.send(new SendEmailCommand({ FromEmailAddress: from, Destination: { ToAddresses: [to] }, Content: { Simple: { Subject: { Data: subject, Charset: "UTF-8" }, Body: { Html: { Data: html, Charset: "UTF-8" }, Text: { Data: text, Charset: "UTF-8" } } } } }))
  },
}

/** Drains due outbox rows. Each row is sent at most once per claim; failures retry with backoff (see seller_outbox_claim). */
export async function processSellerOutbox(limit = 25, senders: Senders = defaultSenders) {
  const claimed = await db().rpc("seller_outbox_claim", { p_limit: limit })
  if (claimed.error) throw new Error(claimed.error.message)
  const rows = (claimed.data || []) as any[]
  let sent = 0, failed = 0, skipped = 0
  for (const row of rows) {
    try {
      const [{ data: user }, { data: merchant }] = await Promise.all([
        db().from("users").select("email,preferred_language").eq("id", row.user_id).maybeSingle(),
        db().from("merchants").select("display_name,operating_country").eq("id", row.merchant_id).maybeSingle(),
      ])
      if (!user || !merchant || row.channel !== "email") {
        await db().rpc("seller_outbox_done", { p_id: row.id, p_status: "skipped", p_error: "recipient unavailable" })
        skipped++
        continue
      }
      const msg = renderAlert(row.kind as AlertKind, row.payload, { lang: user.preferred_language || "en", merchantName: merchant.display_name, portalUrl: resolveSellerUrl(), timeZone: zoneForCountry((merchant as any).operating_country) })
      await senders.email(user.email, msg.title, msg.html, msg.text)
      await db().rpc("seller_outbox_done", { p_id: row.id, p_status: "sent" })
      sent++
    } catch (e: any) {
      const message = String(e?.message || e).slice(0, 300)
      const permanent = e?.permanent || message === "SES_NOT_CONFIGURED"
      // not configured / blocked: stop retrying (skipped); transient: leave in 'sending' so the claim backoff retries it
      if (permanent) await db().rpc("seller_outbox_done", { p_id: row.id, p_status: "skipped", p_error: message })
      else await db().rpc("seller_outbox_done", { p_id: row.id, p_status: row.attempts >= 6 ? "failed" : "sending", p_error: message })
      failed++
    }
  }
  return { claimed: rows.length, sent, failed, skipped }
}
