/**
 * What counts as listing content. A change to title, description, photos, category or what is sold sends an approved
 * listing back to review (hidden until approved). Price, stock, availability, hours and prep time stay live.
 */

/** Empty values are equal to absent ones and object keys are ordered, so a re-saved form is not read as an edit. */
function normal(v: unknown): unknown {
  if (v === undefined || v === null || v === "") return null
  if (Array.isArray(v)) return v.length ? v.map(normal) : null
  if (typeof v === "object") {
    const entries = Object.keys(v as object).sort().map((k) => [k, normal((v as Record<string, unknown>)[k])] as const).filter(([, x]) => x !== null)
    return entries.length ? Object.fromEntries(entries) : null
  }
  return v
}

const same = (a: unknown, b: unknown) => JSON.stringify(normal(a)) === JSON.stringify(normal(b))

/** Only fields on both sides can change: a stored row carries every column, so one it lacks was never content. */
function fieldsChanged(fields: readonly string[], next: Record<string, any>, existing: Record<string, any>) {
  return fields.some((f) => f in next && f in existing && !same(next[f], existing[f]))
}

export const PRODUCT_CONTENT_FIELDS = ["title", "short_description", "long_description", "image_url", "gallery", "category", "main_category", "translations", "pricing_type"] as const

/** Option names and choices are what is sold; price differences and availability are not. */
export function optionContent(options: unknown) {
  return (Array.isArray(options) ? options : []).map((g: any) => ({ id: g?.id, name: g?.name, required: Boolean(g?.required), max: g?.max, choices: (g?.choices || []).map((c: any) => ({ id: c?.id, name: c?.name })) }))
}

export function productContentChanged(next: Record<string, any>, existing: Record<string, any>) {
  // Switching between a digital and a physical item changes what is sold; pickup and delivery are only how it is received.
  if ("fulfillment_mode" in next && (next.fulfillment_mode === "digital") !== (existing.fulfillment_mode === "digital")) return true
  if ("options" in next && !same(optionContent(next.options), optionContent(existing.options))) return true
  return fieldsChanged(PRODUCT_CONTENT_FIELDS, next, existing)
}

export const SERVICE_CONTENT_FIELDS = ["title", "short_description", "image_url", "translations", "meeting_instructions", "package_label", "pricing_type", "fulfillment_type", "default_duration_minutes"] as const

export function serviceContentChanged(next: Record<string, any>, existing: Record<string, any>) {
  return fieldsChanged(SERVICE_CONTENT_FIELDS, next, existing)
}
