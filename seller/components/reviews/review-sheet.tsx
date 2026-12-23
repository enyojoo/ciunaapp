"use client"
import * as React from "react"
import { format } from "date-fns"
import { Banner, Button, Field, SidePanel, Textarea, useToast } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { invalidate } from "@/lib/query"
import { useErrorText, useT } from "@/lib/i18n"
import { dateLocale } from "@/components/orders/format"
import { Avatar } from "@/components/money/ui"
import { MAX_REPLY, replyProblem, type SellerReview } from "./logic"
import { EditWindow } from "./edit-window"

/** One review in the right-hand sheet: the words, the reply if there is one, and the reply box while it can be written or edited. */
export function ReviewSheet({ review, onClose, onDone }: { review: SellerReview | null; onClose: () => void; onDone: () => void }) {
  const { t, locale } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const [text, setText] = React.useState("")
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  React.useEffect(() => { setText(review?.reply ?? ""); setError(null) }, [review?.id, review?.reply])

  const canWrite = Boolean(review) && (!review!.reply || review!.reply_editable)
  const problem = replyProblem(text)
  const name = review?.customer_first_name || t("reviews.customer")
  const stars = review ? Math.max(0, Math.min(5, Math.round(review.rating))) : 0

  async function submit() {
    if (!review || problem) return
    setBusy(true); setError(null)
    try {
      await api(`/api/merchant/reviews/${encodeURIComponent(review.id)}/reply`, { method: "POST", json: { reply: text.trim() } })
      invalidate("reviews")
      toast.show(t("reviews.reply.sent"))
      onDone()
      onClose()
    } catch (e) {
      setError(errText(e instanceof ApiError ? e.code : undefined))
    } finally { setBusy(false) }
  }

  return (
    <SidePanel
      open={Boolean(review)}
      onOpenChange={(o) => { if (!o) onClose() }}
      title={t("reviews.sheet.title")}
      description={canWrite ? t("reviews.reply.public") : undefined}
      footer={canWrite ? (
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>{t("action.cancel")}</Button>
          <Button onClick={submit} busy={busy} disabled={Boolean(problem)}>{review?.reply ? t("action.save") : t("reviews.reply.send")}</Button>
        </>
      ) : undefined}
    >
      {review ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Avatar name={name} />
            <div className="min-w-0">
              <p className="text-base font-semibold text-ink">{name} · <span aria-label={t("reviews.stars", { n: stars })}>{stars} ★</span></p>
              <p className="text-[13px] font-medium text-ink-2">{format(new Date(review.created_at), "PP", { locale: dateLocale(locale) })}</p>
            </div>
          </div>
          {review.body ? <p className="whitespace-pre-line break-words text-[15px] text-ink">{review.body}</p> : <p className="text-[15px] text-ink-2">{t("reviews.noText")}</p>}
          {review.reply ? (
            <div className="rounded-[14px] bg-plate-quiet px-3.5 py-3">
              <p className="text-sm font-semibold text-ink">{t("reviews.yourReply")}</p>
              <p className="mt-0.5 whitespace-pre-line break-words text-sm text-ink">{review.reply}</p>
              <EditWindow review={review} />
            </div>
          ) : null}
          {canWrite ? (
            <>
              <Field label={t("reviews.reply.label")} hint={review.reply ? t("reviews.reply.editWindow") : undefined}>
                <Textarea rows={5} value={text} onChange={(e) => setText(e.target.value)} maxLength={MAX_REPLY + 100} />
              </Field>
              <p className={MAX_REPLY - text.length < 0 ? "-mt-2 text-sm font-semibold text-destructive-text" : "-mt-2 text-sm text-muted"} aria-live="polite">{t("reviews.reply.counter", { used: text.length, max: MAX_REPLY })}</p>
              {text.length > MAX_REPLY ? <Banner tone="destructive" title={errText("REPLY_TOO_LONG")} /> : null}
              {error ? <Banner tone="destructive" title={error} /> : null}
            </>
          ) : null}
        </div>
      ) : null}
    </SidePanel>
  )
}
