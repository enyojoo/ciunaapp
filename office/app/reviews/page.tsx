"use client"

import { Toast } from "@/components/ui/toast"
import type React from "react"
import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { MessageSquareOff, Search } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { DecisionDialog } from "@/components/merchants/decision-dialog"
import { api, formatDate, jsonBody } from "@/components/merchants/merchant-lib"
import { RatingStars } from "@/components/reviews/rating-stars"
import { ReviewStatusBadge } from "@/components/reviews/review-status-badge"
import { FLAG_LABEL, HIDE_REASONS, excerpt, type OfficeReview } from "@/components/reviews/review-lib"
import { usePermissions } from "@/lib/permissions"
import { t, tn } from "@/lib/i18n"

const PAGE = 50
const TABS = [
  { value: "published", label: "Published" },
  { value: "hidden", label: "Hidden" },
  { value: "all", label: "All" },
]

export default function ReviewsPage() {
  const { can } = usePermissions()
  const canModerate = can("merchants.review")
  const [tab, setTab] = useState("published")
  const [rating, setRating] = useState("all")
  const [flagged, setFlagged] = useState(false)
  const [scanned, setScanned] = useState<number | null>(null)
  const [search, setSearch] = useState("")
  const [q, setQ] = useState("")
  const [offset, setOffset] = useState(0)
  const [rows, setRows] = useState<OfficeReview[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [hiding, setHiding] = useState<OfficeReview | null>(null)
  const [busy, setBusy] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [openRow, setOpenRow] = useState<OfficeReview | null>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => { setQ(search.trim()); setOffset(0) }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const p = new URLSearchParams({ limit: String(PAGE), offset: String(offset) })
    if (tab !== "all") p.set("status", tab)
    if (rating !== "all") p.set("rating", rating)
    if (q) p.set("q", q)
    if (flagged) p.set("flagged", "1")
    const res = await api<{ reviews: OfficeReview[]; total: number; scanned?: number | null }>(`/api/admin/reviews?${p}`)
    if (res.ok) { setRows(res.data.reviews); setTotal(res.data.total); setScanned(typeof res.data.scanned === "number" ? res.data.scanned : null) } else setError(res.error)
    setLoading(false)
  }, [tab, rating, q, offset, flagged])

  useEffect(() => { load() }, [load])

  async function moderate(review: OfficeReview, action: "hide" | "unhide", reason?: string) {
    setBusy(true)
    setDialogError(null)
    setNotice(null)
    const res = await api(`/api/admin/reviews/${review.id}`, jsonBody("PATCH", { action, reason }))
    setBusy(false)
    if (!res.ok) {
      if (action === "hide") setDialogError(res.error)
      else setError(res.error)
      return
    }
    setHiding(null)
    setOpenRow({ ...review, status: action === "hide" ? "hidden" : "published", hidden_reason: action === "hide" ? reason ?? null : null })
    setNotice(action === "hide" ? t("Review hidden. It no longer counts toward the rating.") : t("Review is published again."))
    load()
  }

  // after a change the list may no longer hold the review (another tab), so keep the opened copy
  const current = openId ? rows.find((r) => r.id === openId) ?? openRow : null
  const shown = useLastValue(current)

  const filtersActive = rating !== "all" || !!search || flagged
  const clearFilters = () => { setFlagged(false); setRating("all"); setSearch(""); setQ(""); setOffset(0) }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title={t("Moderation")} />

        <nav aria-label={t("Moderation")} className="flex flex-wrap gap-2">
          <span aria-current="page" className="inline-flex h-9 items-center rounded-full border border-ink bg-ink px-3.5 text-sm font-semibold text-white">{t("Reviews")}</span>
          {can("finance.manage") ? (
            <Link href="/referrals" className="inline-flex h-9 items-center rounded-full border border-border bg-card px-3.5 text-sm font-semibold text-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2">{t("Referrals")}</Link>
          ) : null}
        </nav>

        <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
          <Tabs value={tab} onValueChange={(v) => { setTab(v); setOffset(0) }}>
            <TabsList aria-label={t("Review status")}>
              {TABS.map((x) => <TabsTrigger key={x.value} value={x.value}>{t(`${x.label}##reviews`)}</TabsTrigger>)}
            </TabsList>
          </Tabs>
          <div className="space-y-1.5">
            <label htmlFor="reviews-rating" className="block text-xs text-muted-foreground">{t("Rating")}</label>
            <Select value={rating} onValueChange={(v) => { setRating(v); setOffset(0) }}>
              <SelectTrigger id="reviews-rating" className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("All ratings")}</SelectItem>
                {[5, 4, 3, 2, 1].map((n) => <SelectItem key={n} value={String(n)}>{tn(n, "{n} star", "{n} stars")}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <Button variant={flagged ? "default" : "outline"} aria-pressed={flagged} onClick={() => { setFlagged(!flagged); setOffset(0) }}>{t("Flagged")}</Button>
          <div className="relative w-full space-y-1.5 sm:ml-auto sm:max-w-xs">
            <label htmlFor="reviews-search" className="block text-xs text-muted-foreground">{t("Search")}</label>
            <Search className="pointer-events-none absolute bottom-3 left-3 size-4 text-muted-foreground" aria-hidden />
            <Input id="reviews-search" className="pl-9" placeholder={t("Search by merchant")} value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          {filtersActive ? <Button variant="ghost" onClick={clearFilters}>{t("Clear")}</Button> : null}
        </div>

        {flagged && scanned !== null ? <p className="text-sm text-muted-foreground">{tn(scanned, "Flags are checked in the newest {n} matching review.", "Flags are checked in the newest {n} matching reviews.")}</p> : null}

        {error && (
          <p className="flex flex-wrap items-center gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={() => void load()}>{t("Retry")}</Button>
          </p>
        )}

        <Card className="gap-0 overflow-hidden py-0">
          <div className="max-h-[calc(100vh-18rem)] min-h-40 overflow-auto">
            {!loading && rows.length === 0 && !error ? (
              <>
                    <EmptyState
                      icon={MessageSquareOff}
                      title={filtersActive || tab !== "all" ? t("No reviews match") : t("No reviews yet")}
                      hint={filtersActive ? t("Try another rating or search, or clear the filters.") : t("Customer ratings appear here once they are left.")}
                      action={filtersActive ? <Button variant="outline" onClick={clearFilters}>{t("Clear filters")}</Button> : undefined}
                    />
              </>
            ) : (
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-neutral-surface">
                <TableRow>
                  <TableHead>{t("Author")}</TableHead>
                  <TableHead>{t("Review##noun")}</TableHead>
                  <TableHead className="text-right">{t("Rating")}</TableHead>
                  <TableHead>{t("Store")}</TableHead>
                  <TableHead>{t("Date")}</TableHead>
                  <TableHead>{t("Flag##column")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && rows.length === 0 && [0, 1, 2, 3].map((i) => (
                  <TableRow key={i}><TableCell colSpan={7}><Skeleton className="h-8 w-full" /></TableCell></TableRow>
                ))}
                {rows.map((r) => (
                  <RecordRow key={r.id} data-state={openId === r.id ? "selected" : undefined} onOpen={() => { setError(null); setNotice(null); setOpenRow(r); setOpenId(r.id) }}>
                    <TableCell className="max-w-[160px] min-w-0 break-words text-sm" title={r.customer ?? undefined}>{r.customer ?? "-"}</TableCell>
                    <TableCell className="min-w-[200px] max-w-xs whitespace-normal text-sm">
                      {r.body ? <span title={r.body}>{excerpt(r.body)}</span> : <span className="text-muted-foreground">{t("No text")}</span>}
                      {r.has_reply ? <div className="mt-0.5 text-xs text-muted-foreground">{t("Replied")}</div> : null}
                      {r.status === "hidden" && r.hidden_reason ? <div className="mt-0.5 text-xs text-muted-foreground">{t("Hidden: {reason}", { reason: r.hidden_reason })}</div> : null}
                    </TableCell>
                    <TableCell className="text-right"><RatingStars value={r.rating} /></TableCell>
                    <TableCell>
                      <div className="font-medium">{r.merchant?.name ?? "-"}</div>
                      <div className="text-xs text-muted-foreground">{r.target_type === "expert" ? t("Expert") : t("Store")}</div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm text-muted-foreground">{formatDate(r.created_at)}</TableCell>
                    <TableCell className="text-sm font-medium text-warning-text">{(r.flags ?? []).map((f) => t(FLAG_LABEL[f])).join(", ")}</TableCell>
                    <TableCell><ReviewStatusBadge status={r.status} /></TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
            <span aria-live="polite">{total === 0 ? t("0 reviews") : t("{from}-{to} of {total}", { from: offset + 1, to: Math.min(offset + PAGE, total), total })}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - PAGE))}>{t("Previous")}</Button>
              <Button variant="outline" size="sm" disabled={offset + PAGE >= total || loading} onClick={() => setOffset(offset + PAGE)}>{t("Next")}</Button>
            </div>
          </div>
        </Card>
        <Toast message={notice} />
      </div>

      <Sheet
        open={Boolean(openId)}
        onOpenChange={(o) => { if (!o) setOpenId(null) }}
        title={
          <span className="flex flex-wrap items-center gap-2">
            {t("Review##noun")}
            {shown ? <ReviewStatusBadge status={shown.status} /> : null}
          </span>
        }
        description={shown ? `${shown.merchant?.name ?? "-"} · ${formatDate(shown.created_at)}` : undefined}
        footer={shown && canModerate ? (
          shown.status === "published" ? (
            <Button variant="outline" size="lg" className="flex-1 border-transparent bg-destructive-surface text-destructive-text hover:bg-destructive-surface/70" onClick={() => { setDialogError(null); setHiding(shown) }}>{t("Hide")}</Button>
          ) : (
            <Button size="lg" className="flex-1" disabled={busy} onClick={() => moderate(shown, "unhide")}>{t("Unhide")}</Button>
          )
        ) : null}
      >
        {shown && (
          <div className="space-y-4">
            {error && <p className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">{error}</p>}
            <p className="whitespace-pre-wrap break-words text-[15px]">{shown.body || t("No text")}</p>
            <dl className="divide-y">
              {([
                shown.status === "hidden" && shown.hidden_reason ? [t("Reason hidden"), shown.hidden_reason] : null,
                shown.flags?.length ? [t("Flag##column"), shown.flags.map((f) => t(FLAG_LABEL[f])).join(", ")] : null,
                [shown.target_type === "expert" ? t("Expert") : t("Store"), shown.merchant?.name ?? "-"],
                [t("Author"), shown.customer ?? "-"],
                [t("Rating"), <RatingStars key="r" value={shown.rating} />],
                [t("Reply##noun"), shown.reply || (shown.has_reply ? t("Replied") : t("No reply"))],
              ].filter(Boolean) as Array<[string, React.ReactNode]>).map(([label, value]) => (
                <div key={label} className="flex items-start justify-between gap-4 py-3 text-sm">
                  <dt className="shrink-0 font-semibold">{label}</dt>
                  <dd className="min-w-0 whitespace-pre-wrap break-words text-right">{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
      </Sheet>

      <DecisionDialog
        open={Boolean(hiding)}
        onOpenChange={(o) => { if (!o) setHiding(null) }}
        title={t("Hide this review")}
        description={t("Hidden reviews no longer show to customers or count toward the rating. The reason is kept in the audit log.")}
        confirmLabel={t("Hide review")}
        destructive
        minLength={3}
        templates={HIDE_REASONS}
        busy={busy}
        error={dialogError}
        onConfirm={(reason) => hiding && moderate(hiding, "hide", reason)}
      />
    </OfficeDashboardLayout>
  )
}
