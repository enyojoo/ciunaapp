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

const statusOf = (l: Listing) => (l.review_status === "pending" ? "in_review" : l.review_status === "rejected" ? "rejected" : l.status)
const sellerOf = (l: Listing) => l.merchants?.display_name || l.hub_vendors?.name || "Seller"
const languageName = (code: string) => { try { return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code } catch { return code } }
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
  const [offset, setOffset] = useState(0)
  const [rows, setRows] = useState<Listing[]>([])
  const [total, setTotal] = useState(0)
  const [counts, setCounts] = useState<Record<string, number | null>>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reviewId, setReviewId] = useState<string | null>(null)

  useEffect(() => {
    const t = setTimeout(() => { setQ(search.trim()); setOffset(0) }, 300)
    return () => clearTimeout(t)
  }, [search])

  const load = useCallback(async () => {
    setLoading(true); setError(null)
    const p = new URLSearchParams({ tab, limit: String(PAGE), offset: String(offset) })
    if (line !== "all") p.set("line", line)
    if (q) p.set("q", q)
    if (mine) p.set("mine", "1")
    if (overSla) p.set("over_sla", "1")
    const r = await api<{ listings: Listing[]; total: number; counts: Record<string, number | null> }>(`/api/admin/listings?${p}`)
    if (r.ok) { setRows(r.data.listings); setTotal(r.data.total); setCounts(r.data.counts) } else setError(r.error)
    setLoading(false)
  }, [tab, line, q, offset, mine, overSla])
  useEffect(() => { void load() }, [load])

  // deep link: /catalog-review?kind=services
  useEffect(() => { if (new URLSearchParams(window.location.search).get("kind") === "services") setKind("services") }, [])

  const changed = () => { void load(); void refreshQueues() }
  const filtered = !!q || line !== "all" || mine || overSla
  const current: ViewFilters = { tab, line: line === "all" ? "" : line, q, mine, over_sla: overSla }
  const applyView = (f: ViewFilters) => {
    setTab(String(f.tab || "pending")); setLine(String(f.line || "all")); setSearch(String(f.q || "")); setQ(String(f.q || ""))
    setMine(f.mine === true); setOverSla(f.over_sla === true); setOffset(0)
  }

  // waiting time and owner only mean something while a listing is waiting
  const waiting = tab === "pending" || mine || overSla || rows.some((l) => l.review_status === "pending")
  const columns = waiting ? 8 : 5

  const clearFilters = () => { setLine("all"); setMine(false); setOverSla(false); setSearch(""); setQ(""); setOffset(0) }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title="Catalog review"
        />

        <Tabs value={kind} onValueChange={setKind}>
          <TabsList aria-label="What to review">
            <TabsTrigger value="products">Products</TabsTrigger>
            <TabsTrigger value="services">Expert services</TabsTrigger>
          </TabsList>
        </Tabs>

        {kind === "services" ? <ServiceReview canReview={canReview} /> : (
        <>

        <p className="text-sm text-muted-foreground">
          {tab === "pending" ? "New and edited listings from Food and Mart sellers, oldest first." : "Live and rejected listings can be decided again."}
        </p>

        <div className="space-y-3">
          <div className="overflow-x-auto">
            <Tabs value={tab} onValueChange={(v) => { setTab(v); setOffset(0) }}>
              <TabsList aria-label="Review status">
                {TABS.map((t) => (
                  <TabsTrigger key={t.value} value={t.value}>
                    {t.label}{typeof counts[t.value] === "number" ? ` (${counts[t.value]})` : ""}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-64">
              <label htmlFor="catalog-search" className="sr-only">Search</label>
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
              <Input id="catalog-search" className="h-10 pl-9" placeholder="Search by name" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <label htmlFor="catalog-line" className="sr-only">Line</label>
            <Select value={line} onValueChange={(v) => { setLine(v); setOffset(0) }}>
              <SelectTrigger id="catalog-line" className="h-10 w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All lines</SelectItem>
                <SelectItem value="food">Food</SelectItem>
                <SelectItem value="mart">Mart</SelectItem>
              </SelectContent>
            </Select>
            <Button variant={mine ? "default" : "outline"} className="h-10" aria-pressed={mine} onClick={() => { setMine(!mine); setOffset(0) }}>Mine</Button>
            <Button variant={overSla ? "default" : "outline"} className="h-10" aria-pressed={overSla} onClick={() => { setOverSla(!overSla); setOffset(0) }}>Over SLA</Button>
            {filtered ? <Button variant="ghost" onClick={clearFilters}>Clear</Button> : null}
            <SavedViews scope="listings" current={current} onApply={applyView} />
          </div>
        </div>

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{error}</span>
            <Button variant="outline" size="sm" onClick={load}>Retry</Button>
          </div>
        )}

        <Card className="gap-0 overflow-hidden py-0">
          <div className="max-h-[calc(100vh-18rem)] min-h-40 overflow-auto">
            {!loading && rows.length === 0 && !error ? (
              <>
                    {filtered ? (
                      <EmptyState icon={PackageSearch} title="No listings match these filters" hint="Try a different search or clear the filters." action={<Button variant="outline" onClick={clearFilters}>Clear filters</Button>} />
                    ) : tab === "pending" ? (
                      <EmptyState icon={CheckCircle2} title="All clear" hint="New and edited listings appear here for review." />
                    ) : (
                      <EmptyState icon={PackageSearch} title="No listings in this tab yet" hint="Listings move here as they are reviewed." />
                    )}
              </>
            ) : (
            <Table>
              <TableHeader className="sticky top-0 z-10 bg-neutral-surface">
                <TableRow>
                  <TableHead className="min-w-56">Listing</TableHead>
                  <TableHead>Seller</TableHead>
                  <TableHead className="text-right">Price</TableHead>
                  <TableHead>Status</TableHead>
                  {waiting ? <TableHead>Waiting</TableHead> : null}
                  {waiting ? <TableHead>SLA</TableHead> : null}
                  {waiting ? <TableHead>Owner</TableHead> : null}
                  <TableHead className="text-right">Action</TableHead>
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
                          <div className="truncate font-medium" title={l.title}>{l.title}</div>
                          <div className="truncate text-xs capitalize text-muted-foreground">{l.service_line_slug}{l.category ? ` · ${l.category}` : ""}</div>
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
                      <Button size="sm" variant="outline" aria-label={`${l.review_status === "pending" ? "Review" : "Open"} ${l.title}`}
                        onClick={(e) => { e.stopPropagation(); setReviewId(l.id) }}>
                        {l.review_status === "pending" ? "Review" : "Open"}
                      </Button>
                    </TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-t px-4 py-3 text-sm text-muted-foreground">
            <span aria-live="polite">{total === 0 ? "0 listings" : `${offset + 1}-${Math.min(offset + PAGE, total)} of ${total}`}</span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - PAGE))}>Previous</Button>
              <Button variant="outline" size="sm" disabled={offset + PAGE >= total || loading} onClick={() => setOffset(offset + PAGE)}>Next</Button>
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
  const [loadError, setLoadError] = useState<string | null>(null)
  const { reasons, key, setKey, message, setMessage, ready: rejectReady, reset } = useReasons(!!id)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [photo, setPhoto] = useState(0)

  const load = useCallback(async () => {
    if (!id) return
    setLoadError(null)
    const r = await api<{ listing: Listing }>(`/api/admin/listings/${id}`)
    if (r.ok) setListing(r.data.listing); else setLoadError(r.error)
  }, [id])

  useEffect(() => {
    setListing(null); reset(); setError(null); setPhoto(0)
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
      setError(r.code === "CLAIMED_BY_OTHER" ? "Another reviewer has claimed this listing." : r.error)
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
      title={listing ? <TitleWithStatus title={listing.title} status={<MerchantStatusBadge status={statusOf(listing)} />} /> : "Listing"}
      description={listing ? <>{sellerOf(listing)} {"·"} <span className="capitalize">{listing.service_line_slug}</span></> : "Loading the listing."}
      footer={listing && canReview ? (
        <>
          <Button variant="outline" className={BLOCK} onClick={onClose} disabled={busy}>Close</Button>
          {status !== "rejected" ? <Button variant="ghost" className={cn(BLOCK, DANGER_QUIET)} disabled={busy || !rejectReady} onClick={() => decide("reject")}>{busy ? "Saving..." : status === "approved" ? "Take down" : "Reject"}</Button> : null}
          {status !== "approved" ? <Button className={BLOCK} disabled={busy} onClick={() => decide("approve")}>{busy ? "Saving..." : status === "rejected" ? "Approve again" : "Approve"}</Button> : null}
        </>
      ) : null}
    >

        {loadError ? (
          <div className="flex items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{loadError}</span><Button variant="outline" size="sm" onClick={load}>Retry</Button>
          </div>
        ) : !listing ? <div className="space-y-3 py-4" aria-busy="true" aria-label="Loading the listing"><Skeleton className="h-48 w-full" /><Skeleton className="h-5 w-2/3" /><Skeleton className="h-5 w-1/2" /></div> : (
          <div className="space-y-5">
            <section className="space-y-2">
              <Eyebrow>As customers will see it</Eyebrow>
              <div className="w-full max-w-64 overflow-hidden rounded-2xl border bg-card">
                {photos.length ? (
                  <img src={photos[photo] ?? photos[0]} alt={`${listing.title}, photo ${photo + 1}`} className="aspect-[4/3] w-full bg-muted object-contain" />
                ) : <p className="flex aspect-[4/3] items-center justify-center bg-warning-surface px-3 text-center text-sm text-warning-text">This listing has no photos.</p>}
                <div className="space-y-0.5 p-3">
                  <p className="font-bold tabular-nums">{priceOf(listing)}</p>
                  <p className="break-words text-sm">{listing.title}</p>
                  <p className="text-xs text-muted-foreground">{sellerOf(listing)}</p>
                </div>
              </div>
              {photos.length > 1 ? (
                <div className="flex gap-2 overflow-x-auto">
                  {photos.map((p, i) => (
                    <button key={p + i} type="button" aria-label={`Photo ${i + 1}`} aria-pressed={i === photo} onClick={() => setPhoto(i)} className={cn("h-14 w-14 shrink-0 overflow-hidden rounded-md border", i === photo && "ring-2 ring-primary")}>
                      <img src={p} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              ) : null}
            </section>

            {Object.entries(listing.translations || {}).some(([, v]) => v?.title || v?.short_description) ? (
              <Group title="Content by language">
                {Object.entries(listing.translations || {}).filter(([, v]) => v?.title || v?.short_description).map(([code, v]) => (
                  <Item key={code} title={languageName(code)} meta={[v.title, v.long_description || v.short_description].filter(Boolean).join(" · ")} />
                ))}
              </Group>
            ) : null}
            <Group>
              <Fact label="Price">{priceOf(listing)}</Fact>
              <Fact label="Category">{listing.category}</Fact>
              {pending ? <Fact label="Target"><SlaChip sla={listing.sla} /></Fact> : null}
              <Fact label="Owner">{ownerLabel(listing.owner)}</Fact>
            </Group>
            <Group title="Description">
              <p className="whitespace-pre-wrap py-2 text-sm">{listing.long_description || listing.short_description || "-"}</p>
            </Group>
            {listing.review_note ? (
              <Group title="Seller sees"><p className="whitespace-pre-wrap py-2 text-sm">{listing.review_note}</p></Group>
            ) : null}
            <Link href={`/products/${listing.id}/edit`} className="inline-block text-sm text-primary-text hover:underline">Edit this listing</Link>

            {!canReview ? (
              <p className="text-sm text-muted-foreground">Your role can view this listing but not decide on it.</p>
            ) : (
              <div className="space-y-3">
                {heldByOther ? <p className="rounded-md bg-warning-surface px-3 py-2 text-sm text-warning-text">Claimed by {ownerLabel(listing.owner)}. Deciding now takes it over only if you are a super admin.</p> : null}
                {status !== "rejected" ? <DecisionFields reasons={reasons} selected={key} onSelect={setKey} message={message} onMessage={setMessage} label={status === "approved" ? "Reason (needed to take down)" : "Reason (needed to reject)"} /> : <p className="text-sm text-muted-foreground">This listing was rejected. Approve it again if that was a mistake.</p>}
                {error ? <p className="text-sm text-destructive-text" role="alert">{error}</p> : null}
              </div>
            )}
          </div>
        )}

    </Sheet>
  )
}
