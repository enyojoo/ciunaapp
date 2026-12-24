import { t } from "@/lib/i18n"

export interface OfficeReview {
  id: string
  merchant_id: string
  target_type: "vendor" | "expert"
  rating: number
  body: string
  language: string | null
  status: "published" | "hidden"
  hidden_reason: string | null
  reply: string | null
  has_reply: boolean
  created_at: string
  customer: string | null
  merchant: { name: string; type: string; slug: string } | null
  flags?: Array<"contact_details" | "own_business">
}

export const FLAG_LABEL = { contact_details: "Contact details", own_business: "Own business" } as const

export const HIDE_REASONS = ["Contains personal data.", "Not about this purchase.", "Abusive language."]

export function excerpt(text: string, max = 90): string {
  const s = text.replace(/\s+/g, " ").trim()
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s
}

export function starsText(n: number): string {
  return t("{n} out of 5", { n })
}
