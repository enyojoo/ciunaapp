"use client"
import * as React from "react"
import { Button, ImagePlus, StatusBadge, X } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { useT } from "@/lib/i18n"

/** The request shapes /api/support returns (the same ones the Ciuna app reads). */
export type SupportStatus = "open" | "awaiting_customer" | "resolved"
export interface SupportRequest { id: string; public_id: string; topic: string; subject: string; status: SupportStatus; customer_unread: number; last_message_at: string; last_message_preview: string | null }
export interface SupportMessage { id: number; sender_kind: "customer" | "agent" | "system"; body: string; created_at: string; attachments?: Array<{ id: string; url: string }> }
export interface SupportThread { request: { id: string; public_id: string; subject: string; status: SupportStatus; customer_unread: number }; messages: SupportMessage[] }

export const TOPICS = ["order", "payment", "transfer", "account", "booking", "other"] as const
export type Topic = (typeof TOPICS)[number]
export const MAX_BODY = 4000
export const MAX_PHOTOS = 3
export const chars = (s: string) => [...s].length

/** In review and Awaiting you are warning, Resolved is success. */
export function SupportStatusBadge({ status }: { status: SupportStatus }) {
  const { t } = useT()
  if (status === "resolved") return <StatusBadge status="completed" label={t("support.req.resolved")} />
  if (status === "awaiting_customer") return <StatusBadge status="awaiting" label={t("support.req.statusAwaiting")} />
  return <StatusBadge status="pending" label={t("support.req.statusOpen")} />
}

/** An API error code as words for the support screens. */
export function useSupportError() {
  const { t } = useT()
  return (code: string | undefined) => {
    switch (code) {
      case "SUPPORT_TOO_MANY_OPEN": case "SUPPORT_CLOSED": case "RATE_LIMITED": return t(`support.req.err_${code}`)
      case "SUPPORT_SUBJECT_INVALID": return t("support.req.err_SUBJECT")
      case "MESSAGE_EMPTY": return t("support.req.err_EMPTY")
      case "ATTACHMENT_TOO_LARGE": case "ATTACHMENT_TYPE_INVALID": case "ATTACHMENT_TOO_MANY": case "ATTACHMENT_INVALID": case "ATTACHMENTS_UNAVAILABLE": return t(`errors.${code}`)
      default: return t("support.req.err_GENERIC")
    }
  }
}

export function formatDay(iso: string, locale: string) {
  try { return new Date(iso).toLocaleDateString(locale, { month: "short", day: "numeric" }) } catch { return "" }
}
export function formatTime(iso: string, locale: string) {
  try { return new Date(iso).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" }) } catch { return "" }
}

interface Photo { id: string; url: string }

/** Photos for one message: pick, upload at once (multipart `file`), remove; `ids` go with the message. Hidden until the server has photos on. */
export function useSupportPhotos() {
  const { t } = useT()
  const [enabled, setEnabled] = React.useState(false)
  const [photos, setPhotos] = React.useState<Photo[]>([])
  const [uploading, setUploading] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => {
    let live = true
    api<{ enabled?: boolean }>("/api/support/attachments", { merchantId: null }).then((r) => { if (live) setEnabled(Boolean(r.enabled)) }).catch(() => undefined)
    return () => { live = false }
  }, [])

  const add = React.useCallback(async (file: File) => {
    if (uploading || photos.length >= MAX_PHOTOS) return
    setUploading(true); setError(null)
    try {
      const form = new FormData()
      form.set("file", file)
      const res = await api<{ id: string }>("/api/support/attachments", { method: "POST", body: form, merchantId: null })
      setPhotos((p) => [...p, { id: res.id, url: URL.createObjectURL(file) }])
    } catch (e) {
      const code = e instanceof ApiError ? e.code : ""
      setError(code === "ATTACHMENT_TOO_LARGE" ? t("support.photos.tooLarge") : t("support.photos.failed"))
    } finally { setUploading(false) }
  }, [uploading, photos.length, t])

  return { enabled, photos, uploading, error, ids: photos.map((p) => p.id), add, remove: (id: string) => setPhotos((p) => p.filter((x) => x.id !== id)), reset: () => setPhotos([]) }
}

/** Add photos button and the thumbnails already added. */
export function PhotoStrip({ state }: { state: ReturnType<typeof useSupportPhotos> }) {
  const { t } = useT()
  const input = React.useRef<HTMLInputElement>(null)
  if (!state.enabled) return null
  return (
    <div className="flex flex-col items-start gap-2.5">
      {state.photos.length > 0 ? (
        <div className="flex gap-2.5">
          {state.photos.map((p) => (
            <div key={p.id} className="relative size-16">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.url} alt="" className="size-16 rounded-[14px] bg-plate-quiet object-cover" />
              <button type="button" onClick={() => state.remove(p.id)} aria-label={t("support.photos.remove")} className="absolute -right-1.5 -top-1.5 flex size-6 items-center justify-center rounded-full bg-ink text-white outline-none focus-visible:ring-2 focus-visible:ring-ring"><X className="size-3.5" aria-hidden /></button>
            </div>
          ))}
        </div>
      ) : null}
      {state.photos.length < MAX_PHOTOS ? (
        <>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void state.add(f) }} />
          <Button type="button" variant="secondary" size="sm" busy={state.uploading} onClick={() => input.current?.click()}><ImagePlus aria-hidden />{t("support.photos.add")}</Button>
        </>
      ) : null}
      {state.error ? <p role="alert" className="text-[13px] font-medium text-destructive-text">{state.error}</p> : null}
    </div>
  )
}

