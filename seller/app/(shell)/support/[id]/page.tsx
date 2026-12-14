"use client"
import * as React from "react"
import { useParams } from "next/navigation"
import { Banner, Button, PageHeader, Send, Skeleton, Textarea, cn } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { useQuery, invalidate } from "@/lib/query"
import { useT } from "@/lib/i18n"
import { BackLink } from "@/components/money/ui"
import { MAX_BODY, PhotoStrip, SupportStatusBadge, chars, formatTime, useSupportError, useSupportPhotos, type SupportThread } from "@/components/support/parts"

/** A request: the conversation with Ciuna support, a reply box with photos, and Mark resolved. Refreshes every 8 seconds. */
export default function SupportThreadPage() {
  const { id } = useParams<{ id: string }>()
  const requestId = String(id || "")
  const { t, locale } = useT()
  const errText = useSupportError()
  const thread = useQuery<SupportThread>(`support:${requestId}`, () => api<SupportThread>(`/api/support/requests/${encodeURIComponent(requestId)}`, { merchantId: null }), { refreshMs: 8000 })
  const photos = useSupportPhotos()
  const [draft, setDraft] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const readFor = React.useRef(0)
  const end = React.useRef<HTMLDivElement>(null)
  const data = thread.data

  // Opening the thread clears the unread dot, once per new reply.
  React.useEffect(() => {
    if (data && data.request.customer_unread > 0 && readFor.current !== data.messages.length) {
      readFor.current = data.messages.length
      void api(`/api/support/requests/${encodeURIComponent(requestId)}/read`, { method: "POST", json: {}, merchantId: null }).then(() => invalidate("support")).catch(() => undefined)
    }
  }, [data, requestId])
  React.useEffect(() => { end.current?.scrollIntoView({ block: "end" }) }, [data?.messages.length])

  async function send() {
    const text = draft.trim()
    if (!text || busy || photos.uploading) return
    setBusy(true); setError(null)
    try {
      await api(`/api/support/requests/${encodeURIComponent(requestId)}/messages`, { method: "POST", merchantId: null, json: { body: text, attachmentIds: photos.ids.length ? photos.ids : undefined } })
      setDraft(""); photos.reset()
      invalidate("support")
      await thread.reload()
    } catch (e) { setError(errText(e instanceof ApiError ? e.code : undefined)) } // the draft stays
    finally { setBusy(false) }
  }
  async function resolve() {
    setBusy(true); setError(null)
    try {
      await api(`/api/support/requests/${encodeURIComponent(requestId)}/resolve`, { method: "POST", json: {}, merchantId: null })
      invalidate("support")
      await thread.reload()
    } catch (e) { setError(errText(e instanceof ApiError ? e.code : undefined)) }
    finally { setBusy(false) }
  }

  const back = <BackLink href="/settings?tab=account&section=support" label={t("action.back")} />
  if (!data) {
    return (
      <div className="mx-auto w-full md:max-w-[520px]">
        <PageHeader back={back} title={t("support.req.thread")} />
        {thread.error ? <Banner tone="destructive" title={t("support.req.loadFailed")} action={<Button variant="secondary" size="sm" onClick={() => void thread.reload()}>{t("action.retry")}</Button>} /> : <div className="space-y-3"><Skeleton className="h-16 rounded-[20px]" /><Skeleton className="h-16 w-2/3 rounded-[20px]" /></div>}
      </div>
    )
  }
  const resolved = data.request.status === "resolved"
  const over = chars(draft) > MAX_BODY

  return (
    <div className="mx-auto w-full pb-4 md:max-w-[520px]">
      <PageHeader back={back} title={data.request.subject} description={data.request.public_id} action={<SupportStatusBadge status={data.request.status} />} />
      <div className="space-y-3">
        {data.messages.map((m) =>
          m.sender_kind === "system" ? (
            <p key={m.id} className="text-center text-[13px] font-semibold text-ink-2">{m.body === "resolved" ? t("support.req.resolvedLine") : m.body}</p>
          ) : (
            <div key={m.id} className={cn("flex max-w-[84%] flex-col gap-0.5", m.sender_kind === "customer" ? "ml-auto items-end" : "mr-auto items-start")}>
              {m.sender_kind === "agent" ? <span className="text-[13px] font-semibold text-ink-2">{t("support.req.agent")}</span> : null}
              <div className={cn("rounded-[20px] px-4 py-2.5 text-base leading-[22px]", m.sender_kind === "customer" ? "bg-ink text-white" : "bg-white text-ink")}>
                <p className="whitespace-pre-wrap break-words">{m.body}</p>
                {m.attachments?.length ? (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {m.attachments.map((a) => (
                      <a key={a.id} href={a.url} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={a.url} alt={t("support.req.photoFile")} className="size-28 rounded-[14px] bg-plate-quiet object-cover" />
                      </a>
                    ))}
                  </div>
                ) : null}
              </div>
              <span className="text-xs text-ink-2">{formatTime(m.created_at, locale)}</span>
            </div>
          ),
        )}
        <div ref={end} />
      </div>

      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 mt-4 space-y-2.5 bg-canvas px-4 pb-3 pt-2 md:bottom-0 md:mx-0 md:px-0">
        {error ? <Banner tone="destructive" title={error} /> : null}
        {resolved ? (
          <p className="rounded-[14px] bg-neutral-surface px-4 py-2.5 text-[13px] font-semibold text-neutral-text">{t("support.req.resolvedNote")}</p>
        ) : (
          <>
            <PhotoStrip state={photos} />
            <form onSubmit={(e) => { e.preventDefault(); void send() }} className="flex items-end gap-2">
              <Textarea rows={1} value={draft} onChange={(e) => { setDraft(e.target.value); setError(null) }} placeholder={t("support.req.reply")} aria-label={t("support.req.reply")} className={cn("max-h-32 min-h-12 flex-1 resize-none py-3", over && "border-destructive")} />
              <Button type="submit" size="icon" className="rounded-full" aria-label={t("support.req.sendReply")} disabled={!draft.trim() || over || busy || photos.uploading}><Send aria-hidden /></Button>
            </form>
            <div className="flex items-center justify-between">
              <Button type="button" variant="secondary" size="sm" onClick={() => void resolve()} disabled={busy}>{t("support.req.markResolved")}</Button>
              <span className={cn("text-xs", over ? "font-bold text-destructive-text" : "text-ink-2")}>{t("support.req.counter", { used: chars(draft), max: MAX_BODY })}</span>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
