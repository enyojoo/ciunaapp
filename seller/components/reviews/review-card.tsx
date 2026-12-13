"use client"
import { format } from "date-fns"
import { Clock, Lock } from "@ciuna/ui-web"
import { Button } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { dateLocale } from "@/components/orders/format"
import { Avatar } from "@/components/money/ui"
import type { SellerReview } from "./logic"

/** One review row: avatar, "Ada O. · 5 ★", the words, the seller's reply if there is one, and Reply. */
export function ReviewCard({ review, canReply, onReply }: { review: SellerReview; canReply: boolean; onReply: (r: SellerReview) => void }) {
  const { t, locale } = useT()
  const name = review.customer_first_name || t("reviews.customer")
  const date = format(new Date(review.created_at), "PP", { locale: dateLocale(locale) })
  const stars = Math.max(0, Math.min(5, Math.round(review.rating)))
  return (
    <div className="relative flex items-start gap-3 p-4 before:absolute before:left-4 before:right-0 before:top-0 before:h-px before:bg-hairline first:before:hidden">
      <Avatar name={name} />
      <div className="min-w-0 flex-1">
        <p className="text-[15px] font-semibold leading-[22px] text-ink">
          {name} · <span aria-label={t("reviews.stars", { n: stars })}>{stars} ★</span>
        </p>
        <p className="sr-only">{date}</p>
        {review.body ? <p className="mb-2 mt-0.5 whitespace-pre-line break-words text-sm font-medium text-ink">{review.body}</p> : <p className="mb-2 mt-0.5 text-sm font-medium text-ink-2">{t("reviews.noText")}</p>}
        {review.reply ? (
          <div className="mb-2 rounded-[14px] bg-plate-quiet px-3.5 py-3">
            <p className="text-sm font-semibold text-ink">{t("reviews.yourReply")}</p>
            <p className="mt-0.5 whitespace-pre-line break-words text-sm text-ink">{review.reply}</p>
            <EditWindow review={review} />
          </div>
        ) : null}
        {canReply && (!review.reply || review.reply_editable) ? (
          <Button variant="secondary" size="sm" onClick={() => onReply(review)}>{review.reply ? t("reviews.editReply") : t("reviews.reply")}</Button>
        ) : null}
      </div>
    </div>
  )
}

/** Names the edit window under a posted reply: hours left while editable, a locked note after. */
function EditWindow({ review }: { review: SellerReview }) {
  const { t } = useT()
  if (review.reply_editable) {
    const until = review.reply_editable_until ? new Date(review.reply_editable_until).getTime() : null
    const hours = until ? Math.max(1, Math.ceil((until - Date.now()) / 3_600_000)) : null
    return <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-ink-2"><Clock className="size-4 shrink-0" aria-hidden />{hours ? t("reviews.editLeft", { hours }) : t("reviews.reply.editWindow")}</p>
  }
  return <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-ink-2"><Lock className="size-4 shrink-0" aria-hidden />{t("reviews.locked")}</p>
}
