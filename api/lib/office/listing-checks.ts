import type { createServerClient } from "@/lib/supabase"
import { hasContactDetails } from "@/lib/office/review-flags"

type DB = ReturnType<typeof createServerClient>
/** Below this many comparable live listings a price range means nothing. */
const ENOUGH = 5

export interface ListingChecks {
  photos: number
  contactDetails: boolean
  price: { amount: number; currency: string; min: number; max: number; compared: number; within: boolean } | null
  /** The seller's languages and whether the listing has its text in each. */
  languages: Array<{ code: string; provided: boolean }>
}

/** What can be checked from the data alone; a person still decides. */
export async function listingChecks(db: DB, l: Record<string, any>): Promise<ListingChecks> {
  const gallery = Array.isArray(l.gallery) ? l.gallery : []
  const translations: Record<string, any> = l.translations || {}
  const texts = [l.title, l.short_description, l.long_description, ...Object.values(translations).flatMap((t: any) => [t?.title, t?.short_description, t?.long_description])]

  let price: ListingChecks["price"] = null
  const amount = Number(l.sale_price ?? l.fixed_amount ?? l.list_price)
  if (amount > 0 && l.category && l.fixed_currency) {
    const peers = await db.from("hub_products").select("sale_price,fixed_amount,list_price").eq("service_line_slug", l.service_line_slug).eq("category", l.category).eq("fixed_currency", l.fixed_currency).eq("status", "live").neq("id", l.id).limit(1000)
    const prices = ((peers.data || []) as any[]).map((p) => Number(p.sale_price ?? p.fixed_amount ?? p.list_price)).filter((v) => v > 0)
    if (prices.length >= ENOUGH) {
      const min = Math.min(...prices)
      const max = Math.max(...prices)
      price = { amount, currency: l.fixed_currency, min, max, compared: prices.length, within: amount >= min && amount <= max }
    }
  }

  let languages: ListingChecks["languages"] = []
  if (l.merchant_id) {
    const m = await db.from("merchants").select("languages,default_language").eq("id", l.merchant_id).maybeSingle()
    const own = (m.data as any)?.default_language
    languages = (((m.data as any)?.languages || []) as string[]).map((code) => ({ code, provided: code === own || Boolean(translations[code]?.title) }))
  }

  return { photos: [l.image_url, ...gallery].filter(Boolean).length, contactDetails: texts.some((t) => hasContactDetails(t)), price, languages }
}
