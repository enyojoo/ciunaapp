"use client"

import { useCallback, useEffect, useState } from "react"
import Link from "next/link"
import { CheckCircle2, PackageSearch, Search } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { RecordRow } from "@/components/office/record-row"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet } from "@/components/ui/sheet"
import { MerchantStatusBadge } from "@/components/merchants/merchant-status-badge"
import { RelativeAge } from "@/components/merchants/relative-age"
import { api, jsonBody, type ApiResult } from "@/components/merchants/merchant-lib"
import { formatMoney } from "@/components/finance/finance-lib"
import { OwnerCell, ownerLabel, type Owner } from "@/components/office/owner-cell"
import { SlaChip, type Sla } from "@/components/office/sla-chip"
import { SavedViews, type ViewFilters } from "@/components/office/saved-views"
import { ServiceReview } from "@/components/catalog/service-review"
import { DecisionFields, useReasons } from "@/components/catalog/decision-fields"
import { BLOCK, DANGER_QUIET, Eyebrow, Fact, Group, Item, TitleWithStatus } from "@/components/merchants/record-ui"
import { usePermissions } from "@/lib/permissions"
import { refreshQueues } from "@/lib/office-queues"
import { cn } from "@/lib/utils"
import { intlLocale, t, tn } from "@/lib/i18n"

const PAGE = 50
const TABS = [
  { value: "pending", label: "Needs review" },
  { value: "live", label: "Live" },
  { value: "rejected", label: "Rejected" },
  { value: "paused", label: "Paused" },
  { value: "all", label: "All" },
]

interface Listing {
  id: string
  title: string
  short_description: string | null
  long_description?: string | null
  category: string | null
  status: string
  review_status: "approved" | "pending" | "rejected"
  review_note: string | null
  fixed_amount: number | null
  fixed_currency: string | null
  sale_price: number | null
  list_price: number | null
  image_url: string | null
  gallery?: string[] | null
  translations?: Record<string, { title?: string; short_description?: string; long_description?: string }> | null
  service_line_slug: string
  hub_vendors?: { name: string } | null
  merchants?: { display_name: string } | null
  waiting_since: string | null
  sla: Sla | null
  owner: Owner | null
}

interface Checks {
  photos: number
  contactDetails: boolean
  price: { amount: number; currency: string; min: number; max: number; compared: number; within: boolean } | null
  languages: Array<{ code: string; provided: boolean }>
}

function Check({ ok, label, detail }: { ok: boolean; label: string; detail?: string }) {
  return <Item title={label} meta={detail} end={<span className={cn("rounded-full px-2.5 py-0.5 text-xs font-medium", ok ? "bg-success-surface text-success-text" : "bg-warning-surface text-warning-text")}>{ok ? t("Passes") : t("Look at this")}</span>} />
}

const statusOf = (l: Listing) => (l.review_status === "pending" ? "in_review" : l.review_status === "rejected" ? "rejected" : l.status)
const sellerOf = (l: Listing) => l.merchants?.display_name || l.hub_vendors?.name || t("Seller")
const languageName = (code: string) => { try { return new Intl.DisplayNames([intlLocale("en")], { type: "language" }).of(code) ?? code } catch { return code } }
const priceOf = (l: Listing) => formatMoney(l.sale_price ?? l.fixed_amount ?? l.list_price, l.fixed_currency)

export default function CatalogReviewPage() {
  const { can } = usePermissions()
  const canReview = can("listings.review")
  const [kind, setKind] = useState("products")
  const [tab, setTab] = useState("pending")
  const [line, setLine] = useState("all")
  const [search, setSearch] = useState("")
  const [q, setQ] = useState("")
  const [mine, setMine] = useState(false)
  const [overSla, setOverSla] = useState(false)
  const [unclaimed, setUnclaimed] = useState(false)
  const [offset, setOffset] = useState(0)
  const [rows, setRows] = useState<Listing[]>([])
  const [total, setTotal] = useState(0)
  const [counts, setCounts] = useState<Record<string, number | null>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reviewId, setReviewId] = useState<string | null>(null)

  useEffect(() => {
    const timer = setTimeout(() => { setQ(search.trim()); setOffset(0) }, 300)
    return () => clearTimeout(timer)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    const p = new URLSearchParams({ tab, limit: String(PAGE), offset: String(offset) })
    if (line !== "all") p.set("line", line)
    if (q) p.set("q", q)
    if (mine) p.set("mine", "1")
    if (overSla) p.set("over_sla", "1")
    if (unclaimed) p.set("unclaimed", "1")
    const r = await api<{ listings: Listing[]; total: number; counts: Record<string, number | null> }>(`/api/admin/listings?${p}`)
    if (r.ok) { setRows(r.data.listings); setTotal(r.data.total); setCounts(r.data.counts) } else setError(r.error)
    setLoading(false)
  }, [tab, line, q, offset, mine, overSla, unclaimed])
  useEffect(() => { void load() }, [load])

  // deep link: /catalog-review?kind=services
  useEffect(() => { if (new URLSearchParams(window.location.search).get("kind") === "services") setKind("services") }, [])

  const changed = () => { void load(); void refreshQueues() }
  const filtered = !!q || line !== "all" || mine || overSla || unclaimed
  const current: ViewFilters = { tab, line: line === "all" ? "" : line, q, mine, over_sla: overSla, unclaimed }
  const applyView = (f: ViewFilters) => {
    setTab(String(f.tab || "pending")); setLine(String(f.line || "all")); setSearch(String(f.q || "")); setQ(String(f.q || ""))
    setMine(f.mine === true); setOverSla(f.over_sla === true); setUnclaimed(f.unclaimed === true); setOffset(0)
  }

  // waiting time and owner only mean something while a listing is waiting
  const waiting = tab === "pending" || mine || overSla || unclaimed || rows.some((l) => l.review_status === "pending")
  const columns = waiting ? 8 : 5

  const clearFilters = () => { setLine("all"); setMine(false); setOverSla(false); setUnclaimed(false); setSearch(""); setQ(""); setOffset(0) }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={t("Catalog review")}
        />

        <Tabs value={kind} onValueChange={setKind}>
          <TabsList aria-label={t("What to review")}>
            <TabsTrigger value="products">{t("Products")}</TabsTrigger>
            <TabsTrigger value="services">{t("Expert services")}</TabsTrigger>
          </TabsList>
        </Tabs>

        {kind === "services" ? <ServiceReview canReview={canReview} /> : (
        <>

        <p className="text-sm text-muted-foreground">
          {tab === "pending" ? t("New and edited listings from Food and Mart sellers, oldest first.") : t("Live and rejected listings can be decided again.")}
        </p>

        <div className="space-y-3">
          <div className="overflow-x-auto">
            <Tabs value={tab} onValueChange={(v) => { setTab(v); setOffset(0) }}>
              <TabsList aria-label={t("Review status")}>
                {TABS.map((x) => (
                  <TabsTrigger key={x.value} value={x.value}>
                    {t(`${x.label}##tab`)}{typeof counts[x.value] === "number" ? ` (${counts[x.value]})` : ""}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <label htmlFor="catalog-search" className="sr-only">{t("Search")}</label>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input id="catalog-search" className="h-10 pl-9" placeholder={t("Search by name")} value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <label htmlFor="catalog-line" className="sr-only">{t("Line")}</label>
            <Select value={line} onValueChange={(v) => { setLine(v); setOffset(0) }}>
              <SelectTrigger id="catalog-line" className="h-10 w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t("All lines")}</SelectItem>
                <SelectItem value="food">{t("Food")}</SelectItem>
                <SelectItem value="mart">{t("Mart")}</SelectItem>
              </SelectContent>
            </Select>
            <Button variant={mine ? "default" : "outline"} className="h-10" aria-pressed={mine} onClick={() => { setMine(!mine); setUnclaimed(false); setOffset(0) }}>{t("Mine")}</Button>
            <Button variant={unclaimed ? "default" : "outline"} className="h-10" aria-pressed={unclaimed} onClick={() => { setUnclaimed(!unclaimed); setMine(false); setOffset(0) }}>{t("Unclaimed")}</Button>
            <Button variant={overSla ? "default" : "outline"} className="h-10" aria-pressed={overSla} onClick={() => { setOverSla(!overSla); setOffset(0) }}>{t("Over SLA")}</Button>
            {filtered ? <Button variant="ghost" onClick={clearFilters}>{t("Clear")}</Button> : null}
            <SavedViews scope="listings" current={current} onApply={applyView} />
          </div>
        </div>

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={load}>{t("Retry")}</Button>
          </div>
        )}

        <Card className="gap-0 overflow-hidden py-0">
          <div className="max-h-[calc(100vh-18rem)] min-h-40 overflow-auto">
            {!loading && rows.length === 0 && !error ? (
              <>
                    {filtered ? (
                      <EmptyState icon={PackageSearch} title={t("No listings match these filters")} hint={t("Try a different search or clear the filters.")} action={<Button variant="outline" onClick={clearFilters}>{t("Clear filters")}</Button>} />
                    ) : tab === "pending" ? (
                      <EmptyState icon={CheckCircle2} title={t("All clear")} hint={t("New and edited listings appear here for review.")} />
                    ) : (
                      <EmptyState icon={PackageSearch} title={t("No listings in this tab yet")} hint={t("Listings move here as they are reviewed.")} />
                    )}
              </>
            ) : (
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-neutral-surface">
                <TableRow>
                  <TableHead className="min-w-56">{t("Listing")}</TableHead>
                  <TableHead>{t("Seller")}</TableHead>
                  <TableHead className="text-right">{t("Price")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                  {waiting ? <TableHead>{t("Waiting")}</TableHead> : null}
                  {waiting ? <TableHead>{t("SLA")}</TableHead> : null}
                  {waiting ? <TableHead>{t("Owner")}</TableHead> : null}
                  <TableHead className="text-right">{t("Action")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading && rows.length === 0 && [0, 1, 2, 3].map((i) => (
                  <TableRow key={i}><TableCell colSpan={columns}><Skeleton className="h-10 w-full" /></TableCell></TableRow>
                ))}
                {rows.map((l) => (
                  <RecordRow key={l.id} data-state={reviewId === l.id ? "selected" : undefined} onOpen={() => setReviewId(l.id)}>
                    <TableCell className="max-w-[280px]">
                      <div className="flex items-center gap-3">
                        {l.image_url ? <img src={l.image_url} alt="" className="size-10 shrink-0 rounded-lg object-cover" /> : <div className="size-10 shrink-0 rounded-lg bg-neutral-surface" aria-hidden />}
                        <div className="min-w-0">
                          <div className="min-w-0 break-words font-medium" title={l.title}>{l.title}</div>
                          <div className="min-w-0 break-words text-xs capitalize text-muted-foreground">{t(`${l.service_line_slug}##line`)}{l.category ? ` · ${l.category}` : ""}</div>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>{sellerOf(l)}</TableCell>
                    <TableCell className="whitespace-nowrap text-right tabular-nums">{priceOf(l)}</TableCell>
                    <TableCell><MerchantStatusBadge status={statusOf(l)} /></TableCell>
                    {waiting ? <TableCell>{l.review_status === "pending" ? <RelativeAge iso={l.waiting_since} warn limitHours={l.sla?.limit_hours ?? 12} /> : <span className="text-muted-foreground">-</span>}</TableCell> : null}
                    {waiting ? <TableCell>{l.review_status === "pending" ? <SlaChip sla={l.sla} /> : <span className="text-muted-foreground">-</span>}</TableCell> : null}
                    {waiting ? (
                      <TableCell>
                        {l.review_status === "pending"
                          ? <OwnerCell owner={l.owner} claimUrl={`/api/admin/listings/${l.id}/claim`} canClaim={canReview} onChanged={changed} onError={setError} />
                          : <span className="text-muted-foreground">-</span>}
                      </TableCell>
                    ) : null}
                    <TableCell className="text-right">
                      <Button size="sm" variant="outline" aria-label={l.review_status === "pending" ? t("Review {title}", { title: l.title }) : t("Open {title}", { title: l.title })}
                        onClick={(e) => { e.stopPropagation(); setReviewId(l.id) }}>
                        {l.review_status === "pending" ? t("Review##action") : t("Open")}
                      </Button>
                    </TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
            <span aria-live="polite">{total === 0 ? t("0 listings") : t("{from}-{to} of {total}", { from: offset + 1, to: Math.min(offset + PAGE, total), total })}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - PAGE))}>{t("Previous")}</Button>
              <Button variant="outline" size="sm" disabled={offset + PAGE >= total || loading} onClick={() => setOffset(offset + PAGE)}>{t("Next")}</Button>
            </div>
          </div>
        </Card>
        </>
        )}
      </div>

      <ReviewDialog id={reviewId} canReview={canReview} onClose={() => setReviewId(null)} onChanged={changed} />
    </OfficeDashboardLayout>
  )
}

function ReviewDialog({ id, canReview, onClose, onChanged }: { id: string | null; canReview: boolean; onClose: () => void; onChanged: () => void }) {
  const [listing, setListing] = useState<Listing | null>(null)
  const [checks, setChecks] = useState<Checks | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const { reasons, key, setKey, message, setMessage, ready: rejectReady, reset } = useReasons(!!id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [photo, setPhoto] = useState(0)

  const load = useCallback(async () => {
    if (!id) return
    setLoadError(null)
    const r = await api<{ listing: Listing; checks?: Checks }>(`/api/admin/listings/${id}`)
    if (r.ok) { setListing(r.data.listing); setChecks(typeof r.data.checks?.photos === "number" ? r.data.checks : null) } else setLoadError(r.error)
  }, [id])

  useEffect(() => {
    setListing(null); setChecks(null); reset(); setError(null); setPhoto(0)
    void load()
  }, [id, load, reset])

  const status = listing?.review_status
  const pending = status === "pending"
  const heldByOther = !!listing?.owner && !listing.owner.mine

  const decide = async (action: "approve" | "reject") => {
    if (!id) return
    setBusy(true); setError(null)
    const r: ApiResult<unknown> = await api(`/api/admin/listings/${id}/decision`, jsonBody("POST", action === "approve" ? { action } : { action, template_key: key, message: message.trim() }))
    setBusy(false)
    if (!r.ok) {
      setError(r.code === "CLAIMED_BY_OTHER" ? t("Another reviewer has claimed this listing.") : r.error)
      void load()
      return
    }
    onChanged(); onClose()
  }

  const photos = listing ? [listing.image_url, ...(Array.isArray(listing.gallery) ? listing.gallery : [])].filter((x): x is string => !!x) : []

  return (
    <Sheet
      open={!!id}
      onOpenChange={(o) => { if (!o) onClose() }}
      size="md"
      title={listing ? <TitleWithStatus title={listing.title} status={<MerchantStatusBadge status={statusOf(listing)} />} /> : t("Listing")}
      description={listing ? <>{sellerOf(listing)} {"·"} <span className="capitalize">{t(`${listing.service_line_slug}##line`)}</span></> : t("Loading the listing.")}
      footer={listing && canReview ? (
        <>
          <Button variant="outline" className={BLOCK} onClick={onClose} disabled={busy}>{t("Close")}</Button>
          {status !== "rejected" ? <Button variant="ghost" className={cn(BLOCK, DANGER_QUIET)} disabled={busy || !rejectReady} onClick={() => decide("reject")}>{busy ? t("Saving...") : status === "approved" ? t("Take down") : t("Reject")}</Button> : null}
          {status !== "approved" ? <Button className={BLOCK} disabled={busy} onClick={() => decide("approve")}>{busy ? t("Saving...") : status === "rejected" ? t("Approve again") : t("Approve")}</Button> : null}
        </>
      ) : null}
    >

        {loadError ? (
          <div className="flex items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{loadError}</span><Button variant="outline" size="sm" onClick={load}>{t("Retry")}</Button>
          </div>
        ) : !listing ? <div className="space-y-3 py-4" aria-busy="true" aria-label={t("Loading the listing")}><Skeleton className="h-48 w-full" /><Skeleton className="h-5 w-2/3" /><Skeleton className="h-5 w-1/2" /></div> : (
          <div className="space-y-5">
            <section className="space-y-2">
              <Eyebrow>{t("As customers will see it")}</Eyebrow>
              <div className="w-full max-w-64 overflow-hidden rounded-2xl border bg-card">
                {photos.length ? (
                  <img src={photos[photo] ?? photos[0]} alt={t("{title}, photo {n}", { title: listing.title, n: photo + 1 })} className="aspect-[4/3] w-full bg-muted object-contain" />
                ) : <p className="flex aspect-[4/3] items-center justify-center bg-warning-surface px-3 text-center text-sm text-warning-text">{t("This listing has no photos.")}</p>}
                <div className="space-y-0.5 p-3">
                  <p className="font-bold tabular-nums">{priceOf(listing)}</p>
                  <p className="break-words text-sm">{listing.title}</p>
                  <p className="text-xs text-muted-foreground">{sellerOf(listing)}</p>
                </div>
              </div>
              {photos.length > 1 ? (
                <div className="flex gap-2 overflow-x-auto">
                  {photos.map((p, i) => (
                    <button key={p + i} type="button" aria-label={t("Photo {n}", { n: i + 1 })} aria-pressed={i === photo} onClick={() => setPhoto(i)} className={cn("h-14 w-14 shrink-0 overflow-hidden rounded-md border", i === photo && "ring-2 ring-primary")}>
                      <img src={p} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              ) : null}
            </section>

            {checks ? (
              <Group title={t("Automatic checks")}>
                <Check ok={checks.photos > 0} label={t("Photos")} detail={tn(checks.photos, "{n} photo", "{n} photos")} />
                <Check ok={!checks.contactDetails} label={t("Contact details in text")} detail={checks.contactDetails ? t("A phone number, e-mail, link or handle was found.") : t("None found.")} />
                {checks.price ? (
                  <Check ok={checks.price.within} label={t("Price within category range")} detail={t("{min} to {max} across {n} live listings", { min: formatMoney(checks.price.min, checks.price.currency), max: formatMoney(checks.price.max, checks.price.currency), n: checks.price.compared })} />
                ) : <Item title={t("Price within category range")} meta={t("Not enough live listings in this category to compare.")} />}
              </Group>
            ) : null}
            {(() => {
              const written = Object.entries(listing.translations || {}).filter(([, v]) => v?.title || v?.short_description)
              const missing = (checks?.languages ?? []).filter((l) => !l.provided && !written.some(([code]) => code === l.code))
              return written.length || missing.length ? (
                <Group title={t("Content by language")}>
                  {written.map(([code, v]) => <Item key={code} title={languageName(code)} meta={[v.title, v.long_description || v.short_description].filter(Boolean).join(" · ")} />)}
                  {missing.map((l) => <Item key={l.code} title={languageName(l.code)} meta={t("Not provided")} />)}
                </Group>
              ) : null
            })()}
            <Group>
              <Fact label={t("Price")}>{priceOf(listing)}</Fact>
              <Fact label={t("Category")}>{listing.category}</Fact>
              {pending ? <Fact label={t("Target")}><SlaChip sla={listing.sla} /></Fact> : null}
              <Fact label={t("Owner")}>{ownerLabel(listing.owner)}</Fact>
            </Group>
            <Group title={t("Description")}>
              <p className="whitespace-pre-wrap py-2 text-sm">{listing.long_description || listing.short_description || "-"}</p>
            </Group>
            {listing.review_note ? (
              <Group title={t("Seller sees")}><p className="whitespace-pre-wrap py-2 text-sm">{listing.review_note}</p></Group>
            ) : null}
            <Link href={`/products/${listing.id}/edit`} className="inline-block text-sm text-primary-text hover:underline">{t("Edit this listing")}</Link>

            {!canReview ? (
              <p className="text-sm text-muted-foreground">{t("Your role can view this listing but not decide on it.")}</p>
            ) : (
              <div className="space-y-3">
                {heldByOther ? <p className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text">{t("Claimed by {name}. Deciding now takes it over only if you are a super admin.", { name: ownerLabel(listing.owner) })}</p> : null}
                {status !== "rejected" ? <DecisionFields reasons={reasons} selected={key} onSelect={setKey} message={message} onMessage={setMessage} label={status === "approved" ? t("Reason (needed to take down)") : t("Reason (needed to reject)")} /> : <p className="text-sm text-muted-foreground">{t("This listing was rejected. Approve it again if that was a mistake.")}</p>}
                {error ? <p className="text-sm text-destructive-text" role="alert">{error}</p> : null}
              </div>
            )}
          </div>
        )}

    </Sheet>
  )
}
