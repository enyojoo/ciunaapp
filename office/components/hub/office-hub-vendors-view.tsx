"use client"

import { useEffect, useMemo, useState } from "react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Card } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Plus, Pencil, Loader2, Trash2, Store } from "lucide-react"
import { officeFetch } from "@/lib/api-client"
import { uploadHubVendorPhoto } from "@/lib/upload-hub-assets"
import { COMMUNITY_IDS, MAX_STORE_COMMUNITIES } from "@ciuna/shared"
import { type HubMarketplaceLineSlug } from "@/lib/hub-office-paths"
import { useOfficeData } from "@/hooks/use-office-data"
import { OFFICE_UI_CACHE_TTL_MS } from "@/lib/office-ui-cache"
import { OFFICE_HUB_VENDORS_CACHE_KEY, clearOfficeHubProductsListCache } from "@/lib/hub-office-client-cache"

const HUB_VENDORS_CACHE_VERSION = 2

const DEFAULT_VENDOR_LOCATIONS = [
  "Lagos, Nigeria",
  "Abuja, Nigeria",
  "Port Harcourt, Nigeria",
  "Accra, Ghana",
  "Nairobi, Kenya",
  "London, UK",
  "Saint Petersburg, Russia",
  "Moscow, Russia",
  "United States",
  "Online / nationwide",
  "Other",
]

/** Display name for a community id ("latin_american" becomes "Latin American"). */
function communityName(id: string): string {
  return id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
}

type HubVendor = {
  id: string
  service_line_slug: string
  name: string
  slug: string
  photo_url: string | null
  short_bio: string | null
  location?: string | null
  /** Communities the store serves. Ids from @ciuna/shared. */
  communities?: string[]
  is_published: boolean
  is_verified?: boolean
}

type HubVendorsDisk = {
  vendors: HubVendor[]
  timestamp: number
  v: number
}

function readHubVendorsCacheEntry(): { vendors: HubVendor[]; fresh: boolean } {
  if (typeof window === "undefined") return { vendors: [], fresh: false }
  try {
    const raw = localStorage.getItem(OFFICE_HUB_VENDORS_CACHE_KEY)
    if (!raw) return { vendors: [], fresh: false }
    const parsed = JSON.parse(raw) as HubVendorsDisk
    if (parsed.v !== HUB_VENDORS_CACHE_VERSION) {
      try {
        localStorage.removeItem(OFFICE_HUB_VENDORS_CACHE_KEY)
      } catch {
        /* ignore */
      }
      return { vendors: [], fresh: false }
    }
    const vendors = Array.isArray(parsed.vendors) ? parsed.vendors : []
    const ts = typeof parsed.timestamp === "number" ? parsed.timestamp : 0
    const fresh = vendors.length > 0 && ts > 0 && Date.now() - ts < OFFICE_UI_CACHE_TTL_MS
    return { vendors, fresh }
  } catch {
    return { vendors: [], fresh: false }
  }
}

function writeHubVendorsCache(vendors: HubVendor[]) {
  if (typeof window === "undefined") return
  try {
    localStorage.setItem(
      OFFICE_HUB_VENDORS_CACHE_KEY,
      JSON.stringify({ vendors, timestamp: Date.now(), v: HUB_VENDORS_CACHE_VERSION }),
    )
  } catch {
    /* ignore */
  }
}

function normalizeVendorSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
}

export function OfficeHubVendorsView({ fixedLineSlug }: { fixedLineSlug: HubMarketplaceLineSlug }) {
  useOfficeData()
  const initial = typeof window !== "undefined" ? readHubVendorsCacheEntry() : { vendors: [] as HubVendor[], fresh: false }
  const [vendors, setVendors] = useState<HubVendor[]>(initial.vendors)
  const [loading, setLoading] = useState(() => !initial.fresh && initial.vendors.length === 0)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState("")
  const [listError, setListError] = useState("")
  const [deleteTarget, setDeleteTarget] = useState<HubVendor | null>(null)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [slugTouched, setSlugTouched] = useState(false)
  const [locationMenuOpen, setLocationMenuOpen] = useState(false)
  const [form, setForm] = useState({
    service_line_slug: fixedLineSlug,
    name: "",
    slug: "",
    photo_url: "",
    short_bio: "",
    location: "",
    is_published: false,
    is_verified: false,
    communities: [] as string[],
  })

  const load = async () => {
    const res = await officeFetch("/api/admin/hub/vendors")
    if (!res.ok) throw new Error("load")
    const data = await res.json()
    const list = data.vendors || []
    setVendors(list)
    writeHubVendorsCache(list)
  }

  useEffect(() => {
    let c = false
    const entry = readHubVendorsCacheEntry()
    if (entry.fresh) {
      setLoading(false)
      return
    }
    ;(async () => {
      try {
        await load()
      } catch {
        if (!c) {
          setVendors([])
          setListError("Could not load vendors.")
        }
      } finally {
        if (!c) setLoading(false)
      }
    })()
    return () => {
      c = true
    }
  }, [])

  const retry = async () => {
    setListError("")
    setLoading(true)
    try {
      await load()
    } catch {
      setListError("Could not load vendors.")
    } finally {
      setLoading(false)
    }
  }

  const visibleVendors = useMemo(
    () => vendors.filter((v) => v.service_line_slug === fixedLineSlug),
    [vendors, fixedLineSlug],
  )

  const locationSuggestions = useMemo(() => {
    const fromVendors = visibleVendors
      .map((v) => String(v.location || "").trim())
      .filter(Boolean)
    return Array.from(new Set([...DEFAULT_VENDOR_LOCATIONS, ...fromVendors]))
  }, [visibleVendors])

  const filteredLocations = useMemo(() => {
    const q = form.location.trim().toLowerCase()
    if (!q) return locationSuggestions
    if (locationSuggestions.some((c) => c.toLowerCase() === q)) return locationSuggestions
    return locationSuggestions.filter((c) => c.toLowerCase().includes(q))
  }, [form.location, locationSuggestions])

  const reset = () => {
    setForm({
      service_line_slug: fixedLineSlug,
      name: "",
      slug: "",
      photo_url: "",
      short_bio: "",
      location: "",
      is_published: false,
      is_verified: false,
      communities: [] as string[],
    })
    setEditingId(null)
    setSlugTouched(false)
  }

  const openCreate = () => {
    setFormError("")
    reset()
    setDialogOpen(true)
  }

  const openEdit = (v: HubVendor) => {
    setFormError("")
    setEditingId(v.id)
    setSlugTouched(true)
    setForm({
      service_line_slug: fixedLineSlug,
      name: v.name,
      slug: v.slug,
      photo_url: v.photo_url || "",
      short_bio: v.short_bio || "",
      location: (v.location || "").trim(),
      is_published: v.is_published,
      is_verified: Boolean(v.is_verified),
      communities: [...(v.communities || [])],
    })
    setDialogOpen(true)
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setFormError("")
    setSaving(true)
    try {
      const body = {
        service_line_slug: fixedLineSlug,
        name: form.name,
        slug: normalizeVendorSlug(form.slug),
        photo_url: form.photo_url || null,
        short_bio: form.short_bio || null,
        location: form.location.trim() || null,
        is_published: form.is_published,
        is_verified: form.is_verified,
        communities: form.communities,
      }
      const path = editingId ? `/api/admin/hub/vendors/${editingId}` : "/api/admin/hub/vendors"
      const method = editingId ? "PATCH" : "POST"
      const res = await officeFetch(path, { method, body: JSON.stringify(body) })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error || "Save failed")
      }
      clearOfficeHubProductsListCache()
      await load()
      setDialogOpen(false)
      reset()
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : "Save failed")
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: string) => {
    const res = await officeFetch(`/api/admin/hub/vendors/${id}`, { method: "DELETE" })
    if (!res.ok) {
      setListError("Delete failed. Try again.")
      return
    }
    clearOfficeHubProductsListCache()
    await load()
  }

  const lineTitle = fixedLineSlug === "food" ? "Food" : "Mart"

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={`${lineTitle} vendors`}
          description={`Stores that sell on ${lineTitle}. Only published vendors show in the app.`}
          actions={
            <Button className="h-10" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden />
              New vendor
            </Button>
          }
        />

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent className="flex max-h-[92dvh] max-w-lg flex-col gap-0 overflow-hidden p-0">
            <DialogHeader className="border-b px-6 py-4 pr-12">
              <DialogTitle>{editingId ? `Edit ${lineTitle} vendor` : `New ${lineTitle} vendor`}</DialogTitle>
              <DialogDescription>Name, storefront details and visibility in the app.</DialogDescription>
            </DialogHeader>
            <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-6 py-5">
                {formError ? (
                  <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
                    {formError}
                  </p>
                ) : null}
                <section className="space-y-4">
                  <h3 className="border-b pb-2 text-base font-semibold">Storefront</h3>
                  <div className="space-y-1.5">
                    <Label htmlFor="vendor-name">Name</Label>
                    <Input
                      id="vendor-name"
                      value={form.name}
                      onChange={(e) => {
                        const name = e.target.value
                        setForm((prev) => ({ ...prev, name, slug: slugTouched ? prev.slug : normalizeVendorSlug(name) }))
                      }}
                      required
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="vendor-slug">URL slug</Label>
                    <Input
                      id="vendor-slug"
                      value={form.slug}
                      onChange={(e) => {
                        setSlugTouched(true)
                        setForm({ ...form, slug: e.target.value })
                      }}
                      placeholder="acme-kitchen"
                      required
                    />
                    <p className="text-xs text-muted-foreground">Lowercase letters, numbers and dashes. Used in the storefront link.</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="vendor-logo">Vendor logo</Label>
                    <Input
                      id="vendor-logo"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        try {
                          setUploadingPhoto(true)
                          const url = await uploadHubVendorPhoto(file)
                          setForm((prev) => ({ ...prev, photo_url: url }))
                        } catch (err) {
                          setFormError(err instanceof Error ? err.message : "Image upload failed")
                        } finally {
                          setUploadingPhoto(false)
                          e.target.value = ""
                        }
                      }}
                    />
                    {uploadingPhoto ? <p className="text-sm text-muted-foreground">Uploading…</p> : null}
                    {form.photo_url ? (
                      <div className="inline-block rounded-md border p-2">
                        <img src={form.photo_url} alt="Vendor logo preview" className="h-20 w-20 rounded object-cover" />
                      </div>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="vendor-bio">Short bio</Label>
                    <Textarea id="vendor-bio" value={form.short_bio} onChange={(e) => setForm({ ...form, short_bio: e.target.value })} rows={3} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="vendor-location">Location</Label>
                    <div className="relative">
                      <Input
                        id="vendor-location"
                        value={form.location}
                        onFocus={() => setLocationMenuOpen(true)}
                        onBlur={() => setTimeout(() => setLocationMenuOpen(false), 120)}
                        onChange={(e) => {
                          setForm({ ...form, location: e.target.value })
                          setLocationMenuOpen(true)
                        }}
                        placeholder="Select or type location"
                        autoComplete="off"
                      />
                      {locationMenuOpen ? (
                        <div className="absolute z-20 mt-1 max-h-44 w-full overflow-y-auto rounded-md border bg-popover shadow-md">
                          {filteredLocations.length > 0 ? (
                            filteredLocations.map((loc) => (
                              <button
                                key={loc}
                                type="button"
                                className="min-h-10 w-full px-3 py-2 text-left text-sm hover:bg-neutral-surface"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  setForm({ ...form, location: loc })
                                  setLocationMenuOpen(false)
                                }}
                              >
                                {loc}
                              </button>
                            ))
                          ) : (
                            <div className="px-3 py-2 text-sm text-muted-foreground">No suggestion. Save to use your own value.</div>
                          )}
                        </div>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">Shown on the vendor storefront. Pick a suggestion or type your own.</p>
                  </div>
                  <div className="space-y-2">
                    <Label>Communities</Label>
                    <p className="text-xs text-muted-foreground">Up to {MAX_STORE_COMMUNITIES}. Shoppers use these to filter Food and Mart.</p>
                    <div className="flex flex-wrap gap-2" role="group" aria-label="Communities">
                      {COMMUNITY_IDS.map((id) => {
                        const on = form.communities.includes(id)
                        const full = !on && form.communities.length >= MAX_STORE_COMMUNITIES
                        return (
                          <button
                            key={id}
                            type="button"
                            disabled={full}
                            aria-pressed={on}
                            className={`min-h-10 rounded-full border px-3 text-sm ${on ? "border-primary bg-primary/10" : "border-input"} disabled:opacity-40`}
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                communities: on ? prev.communities.filter((c) => c !== id) : [...prev.communities, id],
                              }))
                            }
                          >
                            {communityName(id)}
                          </button>
                        )
                      })}
                    </div>
                  </div>
                </section>
                <section className="space-y-3">
                  <h3 className="border-b pb-2 text-base font-semibold">Visibility</h3>
                  <div className="flex items-center gap-2">
                    <Checkbox id="pub" checked={form.is_published} onCheckedChange={(c) => setForm({ ...form, is_published: Boolean(c) })} />
                    <Label htmlFor="pub" className="cursor-pointer font-normal">Published (visible in the app)</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox id="verified" checked={form.is_verified} onCheckedChange={(c) => setForm({ ...form, is_verified: Boolean(c) })} />
                    <Label htmlFor="verified" className="cursor-pointer font-normal">Verified (badge in the app)</Label>
                  </div>
                </section>
              </div>
              <div className="flex shrink-0 justify-end gap-2 border-t bg-background px-6 py-3">
                <Button type="button" variant="outline" className="h-10" onClick={() => setDialogOpen(false)} disabled={saving}>
                  Cancel
                </Button>
                <Button type="submit" className="h-10" disabled={saving || uploadingPhoto}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                  Save
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>

        <AlertDialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null) }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete this vendor?</AlertDialogTitle>
              <AlertDialogDescription>
                {deleteTarget ? `${deleteTarget.name} will be removed from ${lineTitle}.` : ""} This cannot be undone.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  const id = deleteTarget?.id
                  setDeleteTarget(null)
                  if (id) void remove(id)
                }}
              >
                Delete vendor
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {listError ? (
          <p role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive-surface px-4 py-3 text-sm text-destructive-text">
            <span>{listError}</span>
            <Button variant="outline" className="h-10 bg-background" onClick={() => void retry()}>Retry</Button>
          </p>
        ) : null}

        <Card className="gap-0 overflow-hidden py-0">
          {loading ? (
            <div className="space-y-3 p-6" aria-busy="true" aria-label="Loading vendors">
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : visibleVendors.length === 0 ? (
            <EmptyState
              icon={Store}
              title={`No ${lineTitle} vendors yet`}
              hint="Add a vendor so products can be sold from their storefront."
              action={
                <Button className="h-10" onClick={openCreate}>
                  <Plus className="h-4 w-4" aria-hidden />
                  New vendor
                </Button>
              }
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Location</TableHead>
                    <TableHead>Communities</TableHead>
                    <TableHead>Slug</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleVendors.map((v) => {
                    const communities = (v.communities || []).map(communityName).join(", ")
                    return (
                      <TableRow key={v.id}>
                        <TableCell className="max-w-[14rem] truncate font-medium" title={v.name}>{v.name}</TableCell>
                        <TableCell className="max-w-[10rem] truncate text-sm text-muted-foreground" title={(v.location || "").trim()}>
                          {(v.location || "").trim() || "—"}
                        </TableCell>
                        <TableCell className="max-w-[12rem] truncate text-sm text-muted-foreground" title={communities}>
                          {communities || "—"}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{v.slug}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1.5">
                            <Badge className={v.is_published ? "bg-success-surface text-success-text" : "bg-neutral-surface text-neutral-text"}>
                              {v.is_published ? "Published" : "Hidden"}
                            </Badge>
                            {v.is_verified ? <Badge className="bg-refer-surface text-refer">Verified</Badge> : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-2">
                            <Button type="button" variant="outline" size="icon" className="size-10" aria-label={`Edit ${v.name}`} onClick={() => openEdit(v)}>
                              <Pencil className="h-4 w-4" aria-hidden />
                            </Button>
                            <Button type="button" variant="outline" size="icon" className="size-10 text-destructive-text hover:text-destructive-text" aria-label={`Delete ${v.name}`} onClick={() => setDeleteTarget(v)}>
                              <Trash2 className="h-4 w-4" aria-hidden />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
              <p className="border-t px-4 py-3 text-sm text-muted-foreground">
                {visibleVendors.length} {visibleVendors.length === 1 ? "vendor" : "vendors"}
              </p>
            </>
          )}
        </Card>
      </div>
    </OfficeDashboardLayout>
  )
}
