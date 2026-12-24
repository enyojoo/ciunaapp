"use client"

import { t, tn } from "@/lib/i18n"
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
import { Sheet } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Checkbox } from "@/components/ui/checkbox"
import { Plus, Loader2, Trash2, Store } from "lucide-react"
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
  const name = id.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())
  return t(id === "chinese" ? `${name}##community` : name)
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
          setListError(t("Could not load vendors."))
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
      setListError(t("Could not load vendors."))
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
        throw new Error(err.error || t("Save failed"))
      }
      clearOfficeHubProductsListCache()
      await load()
      setDialogOpen(false)
      reset()
    } catch (err: unknown) {
      setFormError(err instanceof Error ? err.message : t("Save failed"))
    } finally {
      setSaving(false)
    }
  }

  const remove = async (id: string) => {
    const res = await officeFetch(`/api/admin/hub/vendors/${id}`, { method: "DELETE" })
    if (!res.ok) {
      setListError(t("Delete failed. Try again."))
      return
    }
    clearOfficeHubProductsListCache()
    await load()
  }

  const lineTitle = t(fixedLineSlug === "food" ? "Food" : "Mart")

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={t("{line} vendors", { line: lineTitle })}
          description={t("Stores that sell on {line}. Only published vendors show in the app.", { line: lineTitle })}
          actions={
            <Button className="h-10" onClick={openCreate}>
              <Plus className="h-4 w-4" aria-hidden />
              {t("New vendor")}
            </Button>
          }
        />

        <Sheet
          open={dialogOpen}
          onOpenChange={setDialogOpen}
          title={editingId ? t("Edit {line} vendor", { line: lineTitle }) : t("New {line} vendor", { line: lineTitle })}
          description={t("Name, storefront details and visibility in the app.")}
          footer={
            <>
              <Button type="button" variant="outline" className="h-10" onClick={() => setDialogOpen(false)} disabled={saving}>
                {t("Cancel")}
              </Button>
              <Button type="submit" form="vendor-form" className="h-10" disabled={saving || uploadingPhoto}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
                {t("Save")}
              </Button>
            </>
          }
        >
            <form id="vendor-form" onSubmit={submit} className="space-y-6">
                {formError ? (
                  <p role="alert" className="rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text">
                    {formError}
                  </p>
                ) : null}
                <section className="space-y-4">
                  <h3 className="border-b pb-2 text-base font-semibold">{t("Storefront")}</h3>
                  <div className="space-y-1.5">
                    <Label htmlFor="vendor-name">{t("Name##title")}</Label>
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
                    <Label htmlFor="vendor-slug">{t("URL slug")}</Label>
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
                    <p className="text-xs text-muted-foreground">{t("Lowercase letters, numbers and dashes. Used in the storefront link.")}</p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="vendor-logo">{t("Vendor logo")}</Label>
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
                          setFormError(err instanceof Error ? err.message : t("Image upload failed"))
                        } finally {
                          setUploadingPhoto(false)
                          e.target.value = ""
                        }
                      }}
                    />
                    {uploadingPhoto ? <p className="text-sm text-muted-foreground">{t("Uploading…")}</p> : null}
                    {form.photo_url ? (
                      <div className="inline-block rounded-md border p-2">
                        <img src={form.photo_url} alt={t("Vendor logo preview")} className="h-20 w-20 rounded object-cover" />
                      </div>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="vendor-bio">{t("Short bio")}</Label>
                    <Textarea id="vendor-bio" value={form.short_bio} onChange={(e) => setForm({ ...form, short_bio: e.target.value })} rows={3} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="vendor-location">{t("Location")}</Label>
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
                        placeholder={t("Select or type location")}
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
                            <div className="px-3 py-2 text-sm text-muted-foreground">{t("No suggestion. Save to use your own value.")}</div>
                          )}
                        </div>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted-foreground">{t("Shown on the vendor storefront. Pick a suggestion or type your own.")}</p>
                  </div>
                  <div className="space-y-2">
                    <Label>{t("Communities")}</Label>
                    <p className="text-xs text-muted-foreground">{t("Up to {n}. Shoppers use these to filter Food and Mart.", { n: MAX_STORE_COMMUNITIES })}</p>
                    <div className="flex flex-wrap gap-2" role="group" aria-label={t("Communities")}>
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
                  <h3 className="border-b pb-2 text-base font-semibold">{t("Visibility")}</h3>
                  <div className="flex items-center gap-2">
                    <Checkbox id="pub" checked={form.is_published} onCheckedChange={(c) => setForm({ ...form, is_published: Boolean(c) })} />
                    <Label htmlFor="pub" className="cursor-pointer font-normal">{t("Published (visible in the app)")}</Label>
                  </div>
                  <div className="flex items-center gap-2">
                    <Checkbox id="verified" checked={form.is_verified} onCheckedChange={(c) => setForm({ ...form, is_verified: Boolean(c) })} />
                    <Label htmlFor="verified" className="cursor-pointer font-normal">{t("Verified (badge in the app)")}</Label>
                  </div>
                </section>
            </form>
        </Sheet>

        <AlertDialog open={!!deleteTarget} onOpenChange={(o) => { if (!o) setDeleteTarget(null) }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("Delete this vendor?")}</AlertDialogTitle>
              <AlertDialogDescription>
                {deleteTarget ? t("{name} will be removed from {line}.", { name: deleteTarget.name, line: lineTitle }) : ""} {t("This cannot be undone.")}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
              <AlertDialogAction
                className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => {
                  const id = deleteTarget?.id
                  setDeleteTarget(null)
                  if (id) void remove(id)
                }}
              >
                {t("Delete vendor")}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {listError ? (
          <p role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive-surface px-4 py-3 text-sm text-destructive-text">
            <span>{listError}</span>
            <Button variant="outline" className="h-10 bg-background" onClick={() => void retry()}>{t("Retry")}</Button>
          </p>
        ) : null}

        <Card className="gap-0 overflow-hidden py-0">
          {loading ? (
            <div className="space-y-3 p-6" aria-busy="true" aria-label={t("Loading vendors")}>
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          ) : visibleVendors.length === 0 ? (
            <EmptyState
              icon={Store}
              title={t("No {line} vendors yet", { line: lineTitle })}
              hint={t("Add a vendor so products can be sold from their storefront.")}
              action={
                <Button className="h-10" onClick={openCreate}>
                  <Plus className="h-4 w-4" aria-hidden />
                  {t("New vendor")}
                </Button>
              }
            />
          ) : (
            <>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("Name##title")}</TableHead>
                    <TableHead>{t("Location")}</TableHead>
                    <TableHead>{t("Communities")}</TableHead>
                    <TableHead>{t("Slug")}</TableHead>
                    <TableHead>{t("Status")}</TableHead>
                    <TableHead className="text-right">{t("Actions")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {visibleVendors.map((v) => {
                    const communities = (v.communities || []).map(communityName).join(", ")
                    return (
                      <RecordRow key={v.id} onOpen={() => openEdit(v)}>
                        <TableCell className="max-w-[14rem] min-w-0 break-words font-medium" title={v.name}>{v.name}</TableCell>
                        <TableCell className="max-w-[10rem] min-w-0 break-words text-sm text-muted-foreground" title={(v.location || "").trim()}>
                          {(v.location || "").trim() || "—"}
                        </TableCell>
                        <TableCell className="max-w-[12rem] min-w-0 break-words text-sm text-muted-foreground" title={communities}>
                          {communities || "—"}
                        </TableCell>
                        <TableCell className="font-mono text-xs">{v.slug}</TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1.5">
                            <Badge className={v.is_published ? "bg-success-surface text-success-text" : "bg-neutral-surface text-neutral-text"}>
                              {v.is_published ? t("Published##vendor") : t("Hidden##vendor")}
                            </Badge>
                            {v.is_verified ? <Badge className="bg-refer-surface text-refer">{t("Verified##vendor")}</Badge> : null}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center justify-end gap-2">
                            <Button type="button" variant="outline" size="icon" className="size-10 text-destructive-text hover:text-destructive-text" aria-label={t("Delete {name}", { name: v.name })} onClick={() => setDeleteTarget(v)}>
                              <Trash2 className="h-4 w-4" aria-hidden />
                            </Button>
                          </div>
                        </TableCell>
                      </RecordRow>
                    )
                  })}
                </TableBody>
              </Table>
              <p className="border-t px-4 py-3 text-sm text-muted-foreground">
                {tn(visibleVendors.length, "{n} vendor", "{n} vendors")}
              </p>
            </>
          )}
        </Card>
      </div>
    </OfficeDashboardLayout>
  )
}
