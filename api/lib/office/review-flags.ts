import type { createServerClient } from "@/lib/supabase"

type DB = ReturnType<typeof createServerClient>
export type ReviewFlag = "contact_details" | "own_business"

const EMAIL = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i
const LINK = /(https?:\/\/|www\.|t\.me\/|wa\.me\/)\S+|\b[a-z0-9-]+\.(ru|com|net|org|io|me|рф)\b/i
const HANDLE = /(^|\s)@[a-z0-9_]{4,}/i
/** Ten to fifteen digits, allowing the spaces, dashes and brackets people write phone numbers with. Shorter runs are mostly prices and years. */
const PHONE = /(?<![\d.,])\+?\d(?:[\s()-]{0,2}\d){9,14}(?![\d.,])/

/** An e-mail address, link, messenger handle or phone number written into free text. */
export function hasContactDetails(text: string | null | undefined): boolean {
  const s = String(text || "")
  return EMAIL.test(s) || LINK.test(s) || HANDLE.test(s) || PHONE.test(s)
}

/** Flags per review id: contact details in the text, or written by someone on the reviewed business's own team. */
export async function reviewFlags(db: DB, rows: Array<{ id: string; body: string | null; user_id?: string | null; merchant_id: string }>): Promise<Record<string, ReviewFlag[]>> {
  const merchants = Array.from(new Set(rows.map((r) => r.merchant_id)))
  const members = merchants.length ? await db.from("merchant_members").select("merchant_id,user_id").in("merchant_id", merchants) : { data: [], error: null }
  const team = new Set(((members.data || []) as any[]).map((m) => `${m.merchant_id}:${m.user_id}`))
  return Object.fromEntries(rows.map((r) => {
    const flags: ReviewFlag[] = []
    if (hasContactDetails(r.body)) flags.push("contact_details")
    if (r.user_id && team.has(`${r.merchant_id}:${r.user_id}`)) flags.push("own_business")
    return [r.id, flags]
  }))
}
