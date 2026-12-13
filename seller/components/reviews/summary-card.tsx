"use client"
import { useT } from "@/lib/i18n"
import type { ReviewSummary } from "./logic"

/** The rating at a glance: the average at 40px, how many reviews, how many still need a reply. */
export function SummaryCard({ summary, needsReply }: { summary: ReviewSummary; needsReply?: number }) {
  const { t } = useT()
  return (
    <div className="flex items-center gap-4 rounded-[20px] bg-white p-4">
      <p className="text-[40px] font-bold leading-[44px] tracking-[-0.01em] tabular-nums text-ink">{summary.avg === null ? "–" : summary.avg.toFixed(1)}</p>
      <div className="min-w-0">
        <p className="text-base font-semibold leading-[22px] text-ink">{summary.count === 1 ? t("reviews.count.one") : t("reviews.count", { count: summary.count })}</p>
        {typeof needsReply === "number" && needsReply > 0 ? <p className="text-[13px] font-medium leading-[18px] text-ink-2">{t("reviews.needReply", { count: needsReply })}</p> : null}
      </div>
    </div>
  )
}
