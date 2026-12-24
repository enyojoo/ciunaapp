import { createHash, randomInt, timingSafeEqual } from "node:crypto"
import { createServerClient } from "@/lib/supabase"
import { assert, check, MerchantError } from "./errors"
import { tableExists } from "./messages"
import { defaultSenders } from "./notify"

/**
 * A six-digit code emailed to the business owner before payout methods change: redirecting payouts is what an
 * intruder would do first. Applies once the business can be paid (live or paused), and once seller-screens.sql has run.
 */
const TABLE = "merchant_confirm_codes"
const PURPOSE = "payout_method"
export const CODE_TTL_MINUTES = 10
export const RESEND_SECONDS = 60
const MAX_ATTEMPTS = 5

export async function payoutCodeRequired(merchant: { status: string }): Promise<boolean> {
  return ["live", "paused"].includes(merchant.status) && (await tableExists(TABLE))
}

async function ownerEmail(merchantId: string): Promise<{ email: string; language: string }> {
  const db = createServerClient()
  const owner = await db.from("merchant_members").select("user_id").eq("merchant_id", merchantId).eq("role", "owner").limit(1).maybeSingle()
  check(owner.error)
  const user = owner.data ? await db.from("users").select("email,preferred_language").eq("id", (owner.data as { user_id: string }).user_id).maybeSingle() : null
  const email = (user?.data as { email?: string } | null)?.email
  assert(email, "CODE_SEND_FAILED", 502)
  return { email: email!, language: (user!.data as { preferred_language?: string }).preferred_language || "en" }
}

export function maskEmail(email: string): string {
  const [name, domain] = email.split("@")
  return `${name.slice(0, 1)}***@${domain}`
}

export async function ownerHint(merchantId: string): Promise<string> {
  return maskEmail((await ownerEmail(merchantId)).email)
}

const hash = (code: string, merchantId: string, userId: string) => createHash("sha256").update(`${merchantId}:${userId}:${code}`).digest("hex")

const TEXT: Record<string, { subject: string; body: (store: string, code: string) => string }> = {
  en: { subject: "Your Ciuna payout code", body: (s, c) => `Code to change payout methods for ${s}: ${c}. It works for 10 minutes. If this was not you, change your password and contact Ciuna support.` },
  ru: { subject: "Код Ciuna для выплат", body: (s, c) => `Код для изменения способов выплат ${s}: ${c}. Действует 10 минут. Если это были не вы, смените пароль и напишите в поддержку Ciuna.` },
  fr: { subject: "Votre code de versement Ciuna", body: (s, c) => `Code pour modifier les moyens de versement de ${s} : ${c}. Valable 10 minutes. Si ce n'est pas vous, changez votre mot de passe et contactez l'assistance Ciuna.` },
  es: { subject: "Tu código de cobros de Ciuna", body: (s, c) => `Código para cambiar los métodos de cobro de ${s}: ${c}. Vale durante 10 minutos. Si no has sido tú, cambia tu contraseña y contacta con el soporte de Ciuna.` },
  pt: { subject: "O seu código de pagamentos Ciuna", body: (s, c) => `Código para alterar os métodos de pagamento de ${s}: ${c}. Válido por 10 minutos. Se não foi você, mude a palavra-passe e contacte o apoio Ciuna.` },
  zh: { subject: "您的 Ciuna 收款验证码", body: (s, c) => `修改 ${s} 收款方式的验证码：${c}。10 分钟内有效。如果不是您本人操作，请修改密码并联系 Ciuna 客服。` },
}

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!)

export async function sendPayoutCode(merchant: { id: string; display_name: string }, userId: string): Promise<{ sentTo: string }> {
  const db = createServerClient()
  const last = await db.from(TABLE).select("created_at").eq("merchant_id", merchant.id).eq("user_id", userId).eq("purpose", PURPOSE).maybeSingle()
  check(last.error)
  const age = last.data ? (Date.now() - Date.parse((last.data as { created_at: string }).created_at)) / 1000 : Infinity
  assert(age >= RESEND_SECONDS, "CODE_TOO_SOON", 429)
  const owner = await ownerEmail(merchant.id)
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0")
  const { error } = await db.from(TABLE).upsert({
    merchant_id: merchant.id, user_id: userId, purpose: PURPOSE, code_hash: hash(code, merchant.id, userId), attempts: 0,
    created_at: new Date().toISOString(), expires_at: new Date(Date.now() + CODE_TTL_MINUTES * 60_000).toISOString(),
  })
  check(error)
  const t = TEXT[owner.language] ?? TEXT.en
  const text = t.body(merchant.display_name, code)
  try {
    await defaultSenders.email(owner.email, t.subject, `<p>${escapeHtml(text)}</p>`, text)
  } catch (e) {
    console.error("payout code email failed", e instanceof Error ? e.message : e)
    await db.from(TABLE).delete().eq("merchant_id", merchant.id).eq("user_id", userId).eq("purpose", PURPOSE)
    throw new MerchantError("CODE_SEND_FAILED", 502)
  }
  return { sentTo: maskEmail(owner.email) }
}

/** Throws unless the code matches. A right code works once; five wrong tries void it. */
export async function consumePayoutCode(merchant: { id: string; status: string }, userId: string, code: unknown): Promise<void> {
  if (!(await payoutCodeRequired(merchant))) return
  const given = String(code ?? "").trim()
  assert(given, "CODE_REQUIRED", 403)
  const db = createServerClient()
  const row = () => db.from(TABLE).select("code_hash,attempts,expires_at").eq("merchant_id", merchant.id).eq("user_id", userId).eq("purpose", PURPOSE).maybeSingle()
  const found = await row()
  check(found.error)
  const saved = found.data as { code_hash: string; attempts: number; expires_at: string } | null
  assert(saved && Date.parse(saved.expires_at) > Date.now() && saved.attempts < MAX_ATTEMPTS, "CODE_EXPIRED", 403)
  const key = db.from(TABLE)
  if (!timingSafeEqual(Buffer.from(saved!.code_hash), Buffer.from(hash(given, merchant.id, userId)))) {
    // Count the try only if nobody else did in between, so parallel guesses cannot share one attempt.
    const bumped = await key.update({ attempts: saved!.attempts + 1 }).eq("merchant_id", merchant.id).eq("user_id", userId).eq("purpose", PURPOSE).eq("attempts", saved!.attempts).select("attempts")
    check(bumped.error)
    throw new MerchantError("CODE_INVALID", 403)
  }
  const used = await key.delete().eq("merchant_id", merchant.id).eq("user_id", userId).eq("purpose", PURPOSE).eq("code_hash", saved!.code_hash).select("attempts")
  check(used.error)
  assert(used.data?.length, "CODE_EXPIRED", 403)
}
