"use client"
import * as React from "react"
import { Banner } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import type { OrderDispute } from "./format"

const STATUSES = ["open", "under_review", "resolved", "rejected"]
export const disputeOpen = (d: OrderDispute | null | undefined) => d?.status === "open" || d?.status === "under_review"

/** The customer's dispute on an order. Nothing when there is none, or on an API that does not send it. */
export function DisputeBanner({ dispute }: { dispute: OrderDispute | null | undefined }) {
  const { t } = useT()
  if (!dispute || !STATUSES.includes(dispute.status)) return null
  const key = `orders.dispute.reason.${dispute.reason}`
  const reason = t(key) === key ? t("orders.dispute.reason.other") : t(key)
  const open = disputeOpen(dispute)
  return (
    <Banner tone={open ? "warning" : "neutral"} title={t(`orders.dispute.title.${dispute.status}`)}>
      {reason}
      {open ? <span className="block">{t("orders.dispute.held")}</span> : null}
    </Banner>
  )
}
