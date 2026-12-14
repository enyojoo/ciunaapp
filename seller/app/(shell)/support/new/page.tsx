"use client"
import * as React from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Banner, Button, Chip, Field, Input, PageHeader, Textarea } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { useSeller } from "@/lib/session"
import { useT } from "@/lib/i18n"
import { invalidate } from "@/lib/query"
import { BackLink, StickyBar } from "@/components/money/ui"
import { MAX_BODY, PhotoStrip, TOPICS, chars, useSupportError, useSupportPhotos, type Topic } from "@/components/support/parts"

/** New request: topic, subject, message and optional photos. The API has no context field, so the business is named on the first line of the message. */
export default function NewSupportRequestPage() {
  const { t } = useT()
  const { merchant } = useSeller()
  const router = useRouter()
  const params = useSearchParams()
  const errText = useSupportError()
  const startTopic = (TOPICS as readonly string[]).includes(String(params.get("topic"))) ? (params.get("topic") as Topic) : "account"
  const [topic, setTopic] = React.useState<Topic>(startTopic)
  const [subject, setSubject] = React.useState(() => String(params.get("subject") || "").slice(0, 120))
  const [body, setBody] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  const photos = useSupportPhotos()

  const context = merchant ? t("support.req.context", { name: merchant.display_name, id: merchant.id }) : ""
  const prefix = context ? `${context}\n\n` : ""
  const max = MAX_BODY - chars(prefix)
  const over = chars(body) > max

  async function send() {
    if (chars(subject.trim()) < 3) return setError(t("support.req.err_SUBJECT"))
    if (!body.trim()) return setError(t("support.req.err_EMPTY"))
    if (photos.uploading) return
    setBusy(true); setError(null)
    try {
      const res = await api<{ id: string }>("/api/support/requests", { method: "POST", merchantId: null, json: { topic, subject: subject.trim(), body: `${prefix}${body.trim()}`, attachmentIds: photos.ids.length ? photos.ids : undefined } })
      invalidate("support")
      router.replace(`/support/${res.id}`)
    } catch (e) { setError(errText(e instanceof ApiError ? e.code : undefined)); setBusy(false) }
  }

  return (
    <div className="mx-auto w-full pb-24 md:max-w-[520px] md:pb-0">
      <PageHeader back={<BackLink href="/settings?tab=account&section=support" label={t("action.back")} />} title={t("support.req.newRequest")} />
      <form id="support-form" onSubmit={(e) => { e.preventDefault(); void send() }} noValidate className="space-y-4">
        <div>
          <p className="mb-2 text-sm font-semibold text-ink">{t("support.req.topicLabel")}</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label={t("support.req.topicLabel")}>
            {TOPICS.map((id) => <Chip key={id} selected={topic === id} onClick={() => setTopic(id)} className="min-h-11">{t(`support.req.topic_${id}`)}</Chip>)}
          </div>
        </div>
        <Field label={t("support.req.subject")}>
          <Input value={subject} maxLength={120} placeholder={t("support.req.subjectPlaceholder")} onChange={(e) => { setSubject(e.target.value); setError(null) }} />
        </Field>
        <div>
          <Field label={t("support.req.message")}>
            <Textarea rows={7} className="resize-none" value={body} onChange={(e) => { setBody(e.target.value); setError(null) }} />
          </Field>
          <p className={over ? "mt-1 text-right text-xs font-bold text-destructive-text" : "mt-1 text-right text-xs text-ink-2"}>{t("support.req.counter", { used: chars(body), max })}</p>
        </div>
        <PhotoStrip state={photos} />
        {error ? <Banner tone="destructive" title={error} /> : null}
      </form>
      <StickyBar>
        <p className="hidden flex-1 text-[13px] font-medium text-ink-2 md:block">{t("support.replyNote")}</p>
        <Button type="submit" form="support-form" size="lg" className="flex-1 md:flex-none" busy={busy} disabled={over || photos.uploading}>{t("support.req.send")}</Button>
      </StickyBar>
    </div>
  )
}
