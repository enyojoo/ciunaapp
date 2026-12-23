"use client"
import * as React from "react"
import { useParams } from "next/navigation"
import { Banner, EmptyState, PageHeader, Skeleton } from "@ciuna/ui-web"
import { Receipt } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { BackLink } from "@/components/money/ui"
import { orderNo, type EarningItem } from "@/components/earnings/data"
import { EarningBody } from "@/components/earnings/record-detail"

/** Earning detail: what you earned on one order, with its gross, the Ciuna fee and its rate, and the net. */
export default function EarningDetailPage() {
  const { merchant, can } = useSeller()
  const { t } = useT()
  const errText = useErrorText()
  const params = useParams<{ id: string }>()
  const id = decodeURIComponent(String(params?.id ?? ""))
  const q = useQuery<{ items: EarningItem[] }>(can("earnings") ? "earnings:recent" : null, () => api("/api/merchant/earnings/items?limit=100"))
  if (!merchant) return null
  if (!can("earnings")) return <SellerNoAccess pageTitle={t("earnings.title")} titleKey="earnings.noAccess.title" bodyKey="earnings.noAccess.body" />

  const item = q.data?.items.find((i) => i.id === id)
  const back = <BackLink href="/earnings" label={t("action.back")} />
  if (!item) {
    return (
      <>
        <PageHeader back={back} title={t("earnings.title")} />
        {q.error && !q.data ? <Banner tone="destructive" title={errText(q.error.code)} /> : q.loading && !q.data ? <Skeleton className="h-40 rounded-[28px]" /> : (
          <div className="rounded-[20px] bg-white"><EmptyState icon={<Receipt />} title={t("earnings.detail.notFound")} /></div>
        )}
      </>
    )
  }

  return (
    <>
      <PageHeader back={back} title={t("earnings.detail.title", { id: orderNo(item) })} />
      <EarningBody item={item} />
    </>
  )
}
