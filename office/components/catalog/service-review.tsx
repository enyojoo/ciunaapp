"use client"

import { useCallback, useEffect, useState } from "react"
import { CheckCircle2, PackageSearch } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { EmptyState } from "@/components/office/empty-state"
import { MerchantStatusBadge } from "@/components/merchants/merchant-status-badge"
import { RelativeAge } from "@/components/merchants/relative-age"
import { api, jsonBody } from "@/components/merchants/merchant-lib"
import { formatMoney } from "@/components/finance/finance-lib"
import { DecisionFields, useReasons } from "@/components/catalog/decision-fields"
import { BLOCK, DANGER_QUIET, Fact, Group, TitleWithStatus } from "@/components/merchants/record-ui"
import { ServicePhoto } from "@/components/experts/service-photo-field"
import { cn } from "@/lib/utils"
import { refreshQueues } from "@/lib/office-queues"
import { t, tn } from "@/lib/i18n"

const PAGE = 50
const TABS = [
  { value: "pending", label: "Needs review" },
  { value: "approved", label: "Approved" },
  { value: "rejected", label: "Rejected" },
  { value: "all", label: "All" },
]

interface Service {
  id: string
  title: string
  short_description: string | null
  image_url?: string | null
  pricing_type: string | null
  hourly_rate: number | null
  hourly_currency: string | null
  fixed_amount: number | null
  fixed_currency: string | null
  package_label: string | null
  fulfillment_type: string | null
  default_duration_minutes: number | null
  is_published: boolean
  review_status: "approved" | "pending" | "rejected"
  review_note: string | null
  updated_at: string
  expert: { display_name: string; slug: string; is_published: boolean } | null
}

const priceOf = (s: Service) =>
  s.fixed_amount != null ? formatMoney(s.fixed_amount, s.fixed_currency)
  : s.hourly_rate != null ? t("{price} / hour", { price: formatMoney(s.hourly_rate, s.hourly_currency) })
  : t("On request")
const statusOf = (s: Service) => (s.review_status === "pending" ? "in_review" : s.review_status === "rejected" ? "rejected" : "live")
const expertOf = (s: Service) => s.expert?.display_name || t("Expert")

/** Expert services waiting for review, and the approved and rejected ones (to take down or restore). */
export function ServiceReview({ canReview }: { canReview: boolean }) {
  const [tab, setTab] = useState("pending")
  const [offset, setOffset] = useState(0)
  const [rows, setRows] = useState<Service[] | null>(null)
  const [total, setTotal] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const open = rows?.find((r) => r.id === openId) ?? null
  const shown = useLastValue(open)

  const load = useCallback(async () => {
    setError(null)
    const r = await api<{ services: Service[]; total: number }>(`/api/admin/listings/services?tab=${tab}&limit=${PAGE}&offset=${offset}`)
    if (r.ok) { setRows(r.data.services || []); setTotal(Number(r.data.total) || 0) }
    else { setRows([]); setTotal(0); setError(r.error) }
  }, [tab, offset])
  useEffect(() => { void load() }, [load])

  const { reasons, key, setKey, message, setMessage, ready, reset } = useReasons(!!openId)
  const [busy, setBusy] = useState(false)
  const [decideError, setDecideError] = useState<string | null>(null)

  const decide = async (action: "approve" | "reject") => {
    if (!open) return
    setBusy(true); setDecideError(null)
    const r = await api(`/api/admin/listings/services/${open.id}/decision`, jsonBody("POST", action === "approve" ? { action } : { action, template_key: key, message: message.trim() }))
    setBusy(false)
    if (!r.ok) { setDecideError(r.error); void load(); return }
    setOpenId(null)
    void load()
    void refreshQueues()
  }

  const s = shown
  const waiting = tab === "pending" || !!rows?.some((r) => r.review_status === "pending")
  return (
    <div className="space-y-4">
      <Tabs value={tab} onValueChange={(v) => { setTab(v); setOffset(0); setRows(null) }}>
        <TabsList aria-label={t("Service review status")}>
          {TABS.map((x) => <TabsTrigger key={x.value} value={x.value}>{t(`${x.label}##tab`)}{x.value === tab && rows && !error ? ` (${total})` : ""}</TabsTrigger>)}
        </TabsList>
      </Tabs>

      {error ? (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
          <span>{error} {t("Service review may not be set up on this environment yet.")}</span>
          <Button variant="outline" size="sm" onClick={() => void load()}>{t("Retry")}</Button>
        </div>
      ) : null}

      <Card className="gap-0 overflow-hidden py-0">
        {rows === null ? (
          <div className="p-4" aria-busy="true" aria-label={t("Loading services")}><Skeleton className="h-10 w-full" /></div>
        ) : rows.length === 0 ? (
          error ? null : tab === "pending"
            ? <EmptyState icon={CheckCircle2} title={t("All clear")} hint={t("New and edited expert services appear here for review.")} />
            : <EmptyState icon={PackageSearch} title={t("No services in this tab")} hint={t("Services move here as they are reviewed.")} />
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="min-w-52">{t("Service")}</TableHead>
                <TableHead>{t("Expert")}</TableHead>
                <TableHead className="text-right">{t("Price")}</TableHead>
                <TableHead>{t("Status")}</TableHead>
                {waiting ? <TableHead>{t("Waiting")}</TableHead> : null}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => (
                <RecordRow key={r.id} data-state={openId === r.id ? "selected" : undefined} onOpen={() => { reset(); setDecideError(null); setOpenId(r.id) }}>
                  <TableCell className="max-w-[22rem]">
                    <div className="flex items-center gap-3"><ServicePhoto src={r.image_url} /><div className="min-w-0 break-words font-medium" title={r.title}>{r.title}</div></div>
                  </TableCell>
                  <TableCell>{expertOf(r)}</TableCell>
                  <TableCell className="whitespace-nowrap text-right tabular-nums">{priceOf(r)}</TableCell>
                  <TableCell><MerchantStatusBadge status={statusOf(r)} /></TableCell>
                  {waiting ? <TableCell>{r.review_status === "pending" ? <RelativeAge iso={r.updated_at} /> : <span className="text-muted-foreground">-</span>}</TableCell> : null}
                </RecordRow>
              ))}
            </TableBody>
          </Table>
        )}
        {total > PAGE ? (
          <div className="flex items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
            <span>{t("{from}-{to} of {total}", { from: offset + 1, to: Math.min(offset + PAGE, total), total })}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - PAGE))}>{t("Previous")}</Button>
              <Button variant="outline" size="sm" disabled={offset + PAGE >= total} onClick={() => setOffset(offset + PAGE)}>{t("Next")}</Button>
            </div>
          </div>
        ) : null}
      </Card>

      <Sheet
        open={!!open}
        onOpenChange={(o) => { if (!o) setOpenId(null) }}
        size="md"
        title={s ? <TitleWithStatus title={s.title} status={<MerchantStatusBadge status={statusOf(s)} />} /> : t("Service")}
        description={s ? expertOf(s) : undefined}
        bodyClassName="space-y-4"
        footer={s && canReview ? (
          <>
            {s.review_status !== "rejected" ? (
              <Button variant="ghost" className={cn(BLOCK, DANGER_QUIET)} disabled={busy || !ready} onClick={() => void decide("reject")}>{s.review_status === "approved" ? t("Take down") : t("Reject")}</Button>
            ) : null}
            {s.review_status !== "approved" ? (
              <Button className={BLOCK} disabled={busy} onClick={() => void decide("approve")}>{s.review_status === "rejected" ? t("Approve again") : t("Approve")}</Button>
            ) : null}
          </>
        ) : null}
      >
        {s ? (
          <>
            {decideError ? <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">{decideError}</p> : null}
            {s.image_url ? (
              <img src={s.image_url} alt={t("{title}, photo {n}", { title: s.title, n: 1 })} className="aspect-[4/3] w-full max-w-64 rounded-2xl border bg-muted object-cover" />
            ) : <p className="text-sm text-muted-foreground">{t("No photo. Customers see the standard picture.")}</p>}
            <Group>
              <Fact label={t("Price")}>{priceOf(s)}{s.package_label ? ` · ${s.package_label}` : ""}</Fact>
              <Fact label={t("Delivered##how")}><span className="capitalize">{s.fulfillment_type ? t(`${s.fulfillment_type.replace(/_/g, " ")}##fulfillment`) : "-"}</span></Fact>
              <Fact label={t("Duration")}>{s.default_duration_minutes ? tn(s.default_duration_minutes, "{n} minute", "{n} minutes") : "-"}</Fact>
              <Fact label={t("Published##label")}>{s.is_published ? t("Yes") : t("No")}{s.expert && !s.expert.is_published ? ` ${t("(the expert profile is not published)")}` : ""}</Fact>
            </Group>
            <Group title={t("Description")}><p className="whitespace-pre-wrap py-2 text-sm">{s.short_description || "-"}</p></Group>
            {s.review_note ? <Group title={t("Seller sees")}><p className="whitespace-pre-wrap py-2 text-sm">{s.review_note}</p></Group> : null}
            {!canReview ? (
              <p className="text-sm text-muted-foreground">{t("Your role can view this service but not decide on it.")}</p>
            ) : s.review_status !== "rejected" ? (
              <DecisionFields reasons={reasons} selected={key} onSelect={setKey} message={message} onMessage={setMessage} label={s.review_status === "approved" ? t("Reason (needed to take down)") : t("Reason (needed to reject)")} />
            ) : null}
          </>
        ) : null}
      </Sheet>
    </div>
  )
}
