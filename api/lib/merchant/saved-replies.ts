import { MerchantError } from "./errors"

export const SAVED_REPLY_LANGUAGES = ["en", "ru", "fr", "es", "pt", "zh"]
export const MAX_SAVED_REPLIES = 30
const MAX_TITLE = 60
const MAX_REPLY = 500

/** A saved reply is a short name plus the text in one or more languages; empty languages are dropped. */
export function cleanSavedReply(body: Record<string, unknown>): { title: string; bodies: Record<string, string> } {
  const title = String(body.title ?? "").trim()
  if (!title || [...title].length > MAX_TITLE) throw new MerchantError("REPLY_TITLE_INVALID", 400)
  const raw = body.bodies && typeof body.bodies === "object" ? (body.bodies as Record<string, unknown>) : {}
  const bodies: Record<string, string> = {}
  for (const lang of SAVED_REPLY_LANGUAGES) {
    const text = typeof raw[lang] === "string" ? (raw[lang] as string).trim() : ""
    if (!text) continue
    if ([...text].length > MAX_REPLY) throw new MerchantError("REPLY_TOO_LONG", 400)
    bodies[lang] = text
  }
  if (!Object.keys(bodies).length) throw new MerchantError("REPLY_TEXT_REQUIRED", 400)
  return { title, bodies }
}
