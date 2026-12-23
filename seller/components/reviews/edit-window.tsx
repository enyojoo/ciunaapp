"use client"
import { Clock, Lock } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import type { SellerReview } from "./logic"

/** Names the edit window under a posted reply: hours left while editable, a locked note after. */
export function EditWindow({ review }: { review: SellerReview }) {
  const { t } = useT()
  if (review.reply_editable) {
    const until = review.reply_editable_until ? new Date(review.reply_editable_until).getTime() : null
    const hours = until ? Math.max(1, Math.ceil((until - Date.now()) / 3_600_000)) : null
    return <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-ink-2"><Clock className="size-4 shrink-0" aria-hidden />{hours ? t("reviews.editLeft", { hours }) : t("reviews.reply.editWindow")}</p>
  }
  return <p className="mt-1.5 flex items-center gap-1.5 text-[13px] font-medium text-ink-2"><Lock className="size-4 shrink-0" aria-hidden />{t("reviews.locked")}</p>
}
