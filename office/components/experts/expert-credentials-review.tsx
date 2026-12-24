"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { officeFetch } from "@/lib/api-client"
import { api } from "@/components/merchants/merchant-lib"
import { MerchantStatusBadge } from "@/components/merchants/merchant-status-badge"
import { BLOCK, DANGER_QUIET, Eyebrow, Group, Item } from "@/components/merchants/record-ui"
import { formatMoney } from "@/components/finance/finance-lib"
import { usePermissions } from "@/lib/permissions"
import { cn } from "@/lib/utils"
import { t } from "@/lib/i18n"

type Data = {
  credentials: Array<{ title: string; issuer?: string; year?: number }>
  yearsExperience: number | null
  review: "none" | "pending" | "approved" | "rejected"
  reason: string | null
  reviewedAt: string | null
  documents?: Array<{ id: string; kind: string; file_name: string | null; status: string; url: string | null }> | null
}

const TONE: Record<Data["review"], string> = { none: "draft", pending: "pending", approved: "approved", rejected: "rejected" }

type PendingService = { id: string; title: string; expert_profile_id: string; fixed_amount: number | null; fixed_currency: string | null; hourly_rate: number | null; hourly_currency: string | null; fulfillment_type: string | null }

/** This expert's services waiting for review. Shown only to roles that review listings. */
function ServicesInReview({ profileId }: { profileId: string }) {
  const [rows, setRows] = useState<PendingService[]>([])
  useEffect(() => {
    void api<{ services: PendingService[] }>("/api/admin/listings/services?tab=pending&limit=100").then((r) => {
      if (r.ok) setRows((r.data.services || []).filter((s) => s.expert_profile_id === profileId))
    })
  }, [profileId])
  if (!rows.length) return null
  return (
    <Group title={t("Services in review")}>
      {rows.map((s) => {
        const price = s.fixed_amount != null ? formatMoney(s.fixed_amount, s.fixed_currency) : s.hourly_rate != null ? t("{price} / hour", { price: formatMoney(s.hourly_rate, s.hourly_currency) }) : t("On request")
        return (
          <Link key={s.id} href="/catalog-review?kind=services" className="block rounded-md outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">
            <Item title={s.title} meta={[price, s.fulfillment_type ? t(`${s.fulfillment_type.replace(/_/g, " ")}##fulfillment`) : null].filter(Boolean).join(" · ")} end={<ChevronRight className="size-4 text-muted-foreground" aria-hidden />} />
          </Link>
        )
      })}
    </Group>
  )
}

/** Approve or reject an expert's listed credentials. A rejection needs a reason the expert sees in Seller. */
export function ExpertCredentialsReview({ profileId }: { profileId: string }) {
  const [data, setData] = useState<Data | null>(null)
  const [error, setError] = useState("")
  const [reason, setReason] = useState("")
  const [busy, setBusy] = useState(false)
  const { can } = usePermissions()

  const load = useCallback(async () => {
    setError("")
    const res = await officeFetch(`/api/admin/expert/profiles/${profileId}/credentials`)
    const j = await res.json().catch(() => ({}))
    if (!res.ok) return setError(j?.error || t("Could not load credentials"))
    setData({ ...j, credentials: j.credentials || [], review: j.review || "none" })
  }, [profileId])

  useEffect(() => {
    void load()
  }, [load])

  const decide = async (decision: "approved" | "rejected") => {
    setBusy(true)
    setError("")
    try {
      const res = await officeFetch(`/api/admin/expert/profiles/${profileId}/credentials`, { method: "POST", body: JSON.stringify({ decision, reason }) })
      const j = await res.json().catch(() => ({}))
      if (!res.ok) return setError(j?.error === "REASON_REQUIRED" ? t("Give a reason for the rejection.") : j?.error || t("Could not save the decision"))
      setReason("")
      await load()
    } finally {
      setBusy(false)
    }
  }

  if (error && !data) return <p className="text-sm text-destructive">{error}</p>
  if (!data) return <p className="text-sm text-muted-foreground">{t("Loading credentials...")}</p>

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Eyebrow>{t("Credentials")}</Eyebrow>
        <MerchantStatusBadge status={TONE[data.review]} className={data.review === "none" ? "sr-only" : undefined} />
      </div>
      {data.credentials.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t("This expert has not listed any credentials.")}</p>
      ) : (
        <Group>
          {data.credentials.map((c, i) => (
            <Item key={i} title={c.title} meta={[c.issuer, c.year].filter(Boolean).join(", ") || t("No issuer or year")} />
          ))}
        </Group>
      )}
      {Array.isArray(data.documents) ? (
        <Group title={t("Uploaded documents")}>
          {data.documents.length === 0 ? <p className="py-2.5 text-sm text-muted-foreground">{t("No documents uploaded yet.")}</p> : null}
          {data.documents.map((doc) => (
            <Item
              key={doc.id}
              title={doc.file_name || doc.kind}
              meta={<>{doc.kind.replace(/_/g, " ")}{doc.url ? <> {"·"} <a className="text-primary-text hover:underline" href={doc.url} target="_blank" rel="noreferrer">{t("View document")}</a></> : null}</>}
              end={<MerchantStatusBadge status={doc.status} />}
            />
          ))}
        </Group>
      ) : null}
      {data.yearsExperience != null ? <p className="text-sm">{t("Years of experience: {n}", { n: data.yearsExperience })}</p> : null}
      {data.review === "rejected" && data.reason ? <p className="rounded-md bg-neutral-surface px-3 py-2 text-sm text-neutral-text">{t("Reason: {reason}", { reason: data.reason })}</p> : null}
      {can("listings.review") ? <ServicesInReview profileId={profileId} /> : null}
      {data.credentials.length > 0 ? (
        <div className="space-y-2">
          <Eyebrow>{t("Reason shown to the expert, word for word")}</Eyebrow>
          <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t("Reason (required to reject, shown to the expert)")} aria-label={t("Reason (required to reject, shown to the expert)")} rows={2} />
          {error ? <p className="text-sm text-destructive-text" role="alert">{error}</p> : null}
          <div className="flex flex-wrap gap-2 pt-2">
            <Button variant="ghost" className={cn(BLOCK, DANGER_QUIET)} disabled={busy} onClick={() => void decide("rejected")}>{t("Reject")}</Button>
            <Button className={BLOCK} disabled={busy} onClick={() => void decide("approved")}>{t("Approve")}</Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}
