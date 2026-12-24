"use client"
import * as React from "react"
import { api } from "@/lib/api"

/**
 * Unfinished product edits are saved to the server as the seller types, so they can be continued on any device. A draft is
 * only the editor's form: nothing customers see changes until the seller presses Save or Publish. A copy also stays on
 * this device for when the server cannot be reached.
 */
export interface Draft<T = Record<string, unknown>> { id: string; product_id: string | null; base: T; form: T; updated_at: string }
export type DraftState = "idle" | "saving" | "saved" | "local"

const PATH = "/api/merchant/product-drafts"
const key = (merchantId: string, id: string) => `ciuna.seller.draft.${merchantId}.${id}`

function readLocal<T>(merchantId: string, id: string): Draft<T> | null {
  try { return JSON.parse(window.localStorage.getItem(key(merchantId, id)) || "null") } catch { return null }
}
function writeLocal(merchantId: string, draft: Draft<unknown>) {
  try { window.localStorage.setItem(key(merchantId, draft.id), JSON.stringify(draft)) } catch {}
}
function removeLocal(merchantId: string, id: string) {
  try { window.localStorage.removeItem(key(merchantId, id)) } catch {}
}

// One request at a time, so a save still on its way can never bring back a draft that was just removed.
let queue: Promise<unknown> = Promise.resolve()
function inOrder<R>(job: () => Promise<R>): Promise<R> {
  const next = queue.then(job, job)
  queue = next.catch(() => {})
  return next
}

export const listDrafts = <T = Record<string, unknown>,>() => inOrder(() => api<{ drafts: Draft<T>[] }>(PATH).then((r) => r.drafts ?? []))

export function removeDraft(merchantId: string, id: string) {
  removeLocal(merchantId, id)
  return inOrder(() => api(`${PATH}/${id}`, { method: "DELETE" })).catch(() => {})
}

/** A new id for a product that does not exist yet. */
export const newDraftId = () => crypto.randomUUID()

/** What the seller changed (form against base), put on top of the product as it is now. */
function merge<T extends object>(current: T, draft: Draft<T>): T {
  const out = { ...current }
  for (const k of Object.keys(draft.form) as Array<keyof T>) {
    if (JSON.stringify(draft.form[k]) !== JSON.stringify(draft.base?.[k])) out[k] = draft.form[k]
  }
  return out
}

export function useProductDraft<T extends object>({ merchantId, id, productId, form, saved, setForm }: {
  merchantId: string | undefined
  id: string
  productId: string | null
  form: T
  /** JSON of the form as last saved to the product. */
  saved: string
  setForm: (f: T) => void
}) {
  const [state, setState] = React.useState<DraftState>("idle")
  const [restored, setRestored] = React.useState(false)
  const [loaded, setLoaded] = React.useState(false)
  const latest = React.useRef({ form, saved })
  latest.current = { form, saved }
  // The edit not yet sent, so closing the editor straight after typing does not lose it.
  const pending = React.useRef<(() => void) | null>(null)

  React.useEffect(() => {
    if (!merchantId) return
    let cancelled = false
    const local = readLocal<T>(merchantId, id)
    listDrafts<T>()
      .then((all) => all.find((d) => d.id === id) ?? null, () => null)
      .then((server) => {
        if (cancelled) return
        const draft = local && (!server || local.updated_at > server.updated_at) ? local : server
        const { form: now, saved: base } = latest.current
        // Never write over something typed while the draft was loading.
        if (draft && JSON.stringify(now) === base) {
          const next = merge(now, draft)
          if (JSON.stringify(next) !== base) { setForm(next); setRestored(true); setState(draft === server ? "saved" : "local") }
        }
        setLoaded(true)
      })
    return () => { cancelled = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merchantId, id])

  React.useEffect(() => {
    if (!merchantId || !loaded || JSON.stringify(form) === saved) return
    const send = () => {
      pending.current = null
      const draft = { id, product_id: productId, base: JSON.parse(saved) as T, form, updated_at: new Date().toISOString() }
      writeLocal(merchantId, draft)
      inOrder(() => api<{ updatedAt: string }>(`${PATH}/${id}`, { method: "PUT", json: { productId, base: draft.base, form } }))
        .then(() => setState("saved"), () => setState("local"))
    }
    pending.current = send
    setState("saving")
    const timer = setTimeout(send, 800)
    return () => clearTimeout(timer)
  }, [merchantId, id, productId, form, saved, loaded])

  React.useEffect(() => () => pending.current?.(), [])

  /** After Save, Publish, Archive or Discard. */
  const drop = React.useCallback(() => {
    pending.current = null
    setRestored(false)
    setState("idle")
    if (merchantId) void removeDraft(merchantId, id)
  }, [merchantId, id])

  return { state, restored, drop }
}
