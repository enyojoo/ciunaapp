"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { Plus, RefreshCw, UserRound } from "lucide-react"
import { normalizePublicSlug, EXPERT_MAIN_CATEGORIES } from "@ciuna/shared"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Sheet } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { ExpertProfileRecord } from "@/components/experts/expert-profile-record"
import { ExpertsTabs } from "@/components/experts/experts-tabs"
import { TitleWithStatus } from "@/components/merchants/record-ui"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { officeFetch } from "@/lib/api-client"
import { uploadHubExpertPhoto } from "@/lib/upload-hub-assets"
import { t } from "@/lib/i18n"

const DEFAULT_SERVICE_AREAS = [
  "Lagos, Nigeria",
  "Abuja, Nigeria",
  "Port Harcourt, Nigeria",
  "Accra, Ghana",
  "Nairobi, Kenya",
  "London, UK",
  "Saint Petersburg, Russia",
]

type ExpertProfile = {
  id: string
  slug: string | null
  display_name: string
  headline: string | null
  category: string
  main_category?: string | null
  credentials?: unknown[] | null
  credentials_review?: string | null
  is_published: boolean
  updated_at: string
}

const MAIN_LABEL = new Map<string, string>(EXPERT_MAIN_CATEGORIES.map((c) => [c.id, c.label]))

export default function OfficeExpertProfilesPage() {
  const [rows, setRows] = useState<ExpertProfile[]>([])
  const [loading, setLoading] = useState(true)
  // services per profile; null until known, so no count is shown that was not read
  const [counts, setCounts] = useState<Record<string, number> | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  // the profile in the sheet; lastId keeps it on screen while the sheet slides out
  const [openId, setOpenId] = useState<string | null>(null)
  const [lastId, setLastId] = useState<string | null>(null)
  const [openCount, setOpenCount] = useState(0) // remounts the record on each open, so it never shows stale data
  const [saving, setSaving] = useState(false)
  const [uploadingPhoto, setUploadingPhoto] = useState(false)
  const [slugTouched, setSlugTouched] = useState(false)
  const [locationMenuOpen, setLocationMenuOpen] = useState(false)
  const [form, setForm] = useState({
    display_name: "",
    slug: "",
    image_url: "",
    headline: "",
    bio: "",
    category: "Other",
    service_area: "",
    meeting_hint: "",
    is_published: false,
  })

  const load = useCallback(async (quiet?: boolean) => {
    if (!quiet) setLoading(true)
    setLoadError(null)
    try {
      const res = await officeFetch("/api/admin/expert/profiles")
      if (!res.ok) throw new Error("load")
      const j = await res.json()
      setRows((j.profiles || []) as ExpertProfile[])
    } catch {
      setRows([])
      setLoadError(t("Could not load expert profiles."))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    void officeFetch("/api/admin/expert/services")
      .then(async (res) => {
        if (!res.ok) return
        const j = await res.json()
        const next: Record<string, number> = {}
        for (const s of (j.services || []) as { expert_profile_id: string }[]) next[s.expert_profile_id] = (next[s.expert_profile_id] || 0) + 1
        setCounts(next)
      })
      .catch(() => {})
  }, [rows])

  const locationSuggestions = useMemo(() => {
    const fromRows = rows.map((r) => String((r as { service_area?: string | null }).service_area || "").trim()).filter(Boolean)
    return Array.from(new Set([...DEFAULT_SERVICE_AREAS, ...fromRows]))
  }, [rows])

  const filteredLocations = useMemo(() => {
    const q = form.service_area.trim().toLowerCase()
    if (!q) return locationSuggestions
    if (locationSuggestions.some((c) => c.toLowerCase() === q)) return locationSuggestions
    return locationSuggestions.filter((c) => c.toLowerCase().includes(q))
  }, [form.service_area, locationSuggestions])

  const resetForm = () => {
    setForm({
      display_name: "",
      slug: "",
      image_url: "",
      headline: "",
      bio: "",
      category: "Other",
      service_area: "",
      meeting_hint: "",
      is_published: false,
    })
    setSlugTouched(false)
    setFormError(null)
  }

  const handleCreate = async () => {
    const name = form.display_name.trim()
    if (!name) return
    const slugNorm = normalizePublicSlug(form.slug)
    if (!slugNorm) {
      setFormError(t("Set a URL slug using letters, numbers and hyphens."))
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const res = await officeFetch("/api/admin/expert/profiles", {
        method: "POST",
        body: JSON.stringify({
          display_name: name,
          slug: form.slug.trim() || undefined,
          headline: form.headline.trim() || null,
          bio: form.bio.trim() || null,
          category: form.category.trim() || "Other",
          image_url: form.image_url.trim() || null,
          service_area: form.service_area.trim() || null,
          meeting_hint: form.meeting_hint.trim() || null,
          is_published: form.is_published,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error((err as { error?: string }).error || t("create failed"))
      }
      setOpen(false)
      resetForm()
      await load()
    } catch (e) {
      setFormError(e instanceof Error ? e.message : t("Create failed"))
    } finally {
      setSaving(false)
    }
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader
          title={t("Experts")}
          actions={
            <>
              <Button variant="outline" className="h-10" onClick={() => void load()} disabled={loading}>
                <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden />{t("Refresh")}
              </Button>
              <Button className="h-10" onClick={() => { resetForm(); setOpen(true) }}>
                <Plus className="mr-1.5 h-4 w-4" aria-hidden />{t("New profile")}
              </Button>
            </>
          }
        />

        <ExpertsTabs />

        <Sheet
          open={open}
          onOpenChange={setOpen}
          title={t("New expert profile")}
          footer={
            <>
              <Button variant="outline" className="h-10" onClick={() => setOpen(false)}>
                {t("Cancel")}
              </Button>
              <Button
                className="h-10"
                onClick={() => void handleCreate()}
                disabled={saving || !form.display_name.trim() || !normalizePublicSlug(form.slug)}
              >
                {saving ? t("Saving...") : t("Create profile")}
              </Button>
            </>
          }
        >
                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="ex-display">{t("Display name")}</Label>
                    <Input
                      id="ex-display"
                      value={form.display_name}
                      onChange={(e) => {
                        const display_name = e.target.value
                        setForm((prev) => ({
                          ...prev,
                          display_name,
                          slug: slugTouched ? prev.slug : normalizePublicSlug(display_name),
                        }))
                      }}
                      placeholder={t("Dr. Jane Smith")}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ex-slug">{t("URL slug")}</Label>
                    <Input
                      id="ex-slug"
                      value={form.slug}
                      onChange={(e) => {
                        setSlugTouched(true)
                        setForm({ ...form, slug: e.target.value })
                      }}
                      placeholder="jane-smith"
                      required
                    />
                    <p className="text-xs text-muted-foreground">{t("Public profile: /experts/your-slug")}</p>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ex-photo">{t("Photo")}</Label>
                    <Input
                      id="ex-photo"
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml,.svg"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        try {
                          setUploadingPhoto(true)
                          const url = await uploadHubExpertPhoto(file)
                          setForm((prev) => ({ ...prev, image_url: url }))
                        } catch (err) {
                          setFormError(err instanceof Error ? err.message : t("Image upload failed"))
                        } finally {
                          setUploadingPhoto(false)
                          e.target.value = ""
                        }
                      }}
                    />
                    {uploadingPhoto ? <p className="text-sm text-muted-foreground" role="status">{t("Uploading...")}</p> : null}
                    {form.image_url ? (
                      <div className="inline-block rounded-md border p-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={form.image_url} alt="" className="h-20 w-20 rounded-full object-cover" />
                      </div>
                    ) : null}
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ex-headline">{t("Headline")}</Label>
                    <Input
                      id="ex-headline"
                      value={form.headline}
                      onChange={(e) => setForm({ ...form, headline: e.target.value })}
                      placeholder={t("Short tagline for listings")}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ex-bio">{t("Bio")}</Label>
                    <Textarea
                      id="ex-bio"
                      value={form.bio}
                      onChange={(e) => setForm({ ...form, bio: e.target.value })}
                      rows={4}
                      placeholder={t("Background, focus areas, how you help clients")}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ex-cat">{t("Category")}</Label>
                    <Input
                      id="ex-cat"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      placeholder={t("Coaching")}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ex-area">{t("Location")}</Label>
                    <p className="text-xs text-muted-foreground">{t("Shown on the public profile (e.g. city & country).")}</p>
                    <div className="relative">
                      <Input
                        id="ex-area"
                        value={form.service_area}
                        onFocus={() => setLocationMenuOpen(true)}
                        onBlur={() => setTimeout(() => setLocationMenuOpen(false), 120)}
                        onChange={(e) => {
                          setForm({ ...form, service_area: e.target.value })
                          setLocationMenuOpen(true)
                        }}
                        placeholder={t("Select or type area")}
                        autoComplete="off"
                      />
                      {locationMenuOpen ? (
                        <div className="absolute z-20 mt-1 max-h-44 w-full overflow-y-auto rounded-md border bg-popover shadow-md">
                          {filteredLocations.length > 0 ? (
                            filteredLocations.map((loc) => (
                              <button
                                key={loc}
                                type="button"
                                className="w-full px-3 py-2 text-left text-sm hover:bg-neutral-surface"
                                onMouseDown={(e) => e.preventDefault()}
                                onClick={() => {
                                  setForm({ ...form, service_area: loc })
                                  setLocationMenuOpen(false)
                                }}
                              >
                                {loc}
                              </button>
                            ))
                          ) : (
                            <div className="px-3 py-2 text-sm text-muted-foreground">
                              {t("No suggestion. Save to use your custom value.")}
                            </div>
                          )}
                        </div>
                      ) : null}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="ex-meeting">{t("Meeting hint")}</Label>
                    <Textarea
                      id="ex-meeting"
                      value={form.meeting_hint}
                      onChange={(e) => setForm({ ...form, meeting_hint: e.target.value })}
                      rows={2}
                      placeholder={t("Zoom link instructions, office address note")}
                    />
                  </div>
                  <div className="flex items-center justify-between rounded-lg border p-3">
                    <div>
                      <p className="text-sm font-medium">{t("Published##label")}</p>
                      <p className="text-xs text-muted-foreground">{t("Visible on hub discovery when enabled.")}</p>
                    </div>
                    <Switch checked={form.is_published} aria-label={t("Published##label")} onCheckedChange={(v) => setForm({ ...form, is_published: v })} />
                  </div>
                </div>
                {formError ? <p className="text-sm text-destructive-text" role="alert">{formError}</p> : null}
        </Sheet>

        {lastId ? (
          <ExpertProfileRecord
            key={openCount}
            id={lastId}
            variant="sheet"
            open={openId === lastId}
            onClose={() => setOpenId(null)}
            onChanged={() => void load(true)}
          />
        ) : null}

        {loadError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{loadError}</span>
            <Button variant="outline" className="h-9" onClick={() => void load()}>{t("Retry")}</Button>
          </div>
        ) : null}

        <Card className="gap-0 overflow-hidden py-0">
          {loading ? (
            <div className="space-y-2 p-4" aria-busy="true" aria-label={t("Loading profiles")}>
              <Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" />
            </div>
          ) : rows.length === 0 ? (
            !loadError && (
              <EmptyState
                icon={UserRound}
                title={t("No profiles yet")}
                hint={t("Create a profile to list an expert on the hub.")}
                action={<Button className="h-10" onClick={() => { resetForm(); setOpen(true) }}><Plus className="mr-1.5 h-4 w-4" aria-hidden />{t("New profile")}</Button>}
              />
            )
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-44">{t("Expert")}</TableHead>
                  <TableHead>{t("Category")}</TableHead>
                  {counts ? <TableHead className="text-right">{t("Services")}</TableHead> : null}
                  <TableHead>{t("Credentials")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((r) => (
                  <RecordRow key={r.id} data-state={openId === r.id ? "selected" : undefined} onOpen={() => { setLastId(r.id); setOpenId(r.id); setOpenCount((n) => n + 1) }}>
                    <TableCell title={r.display_name}>
                      <div className="font-medium">{r.display_name}</div>
                      <div className="font-mono text-xs text-muted-foreground">{r.slug || "-"}</div>
                    </TableCell>
                    <TableCell className="text-sm">
                      {r.main_category ? t(MAIN_LABEL.get(r.main_category) ?? r.main_category) : <span className="text-muted-foreground">{t("Not set")}</span>}
                      <div className="text-xs text-muted-foreground">{r.category}</div>
                    </TableCell>
                    {counts ? <TableCell className="text-right tabular-nums">{counts[r.id] ?? 0}</TableCell> : null}
                    <TableCell className="text-sm">
                      {r.credentials?.length ? (
                        <>
                          {r.credentials.length}
                          <div className="text-xs text-muted-foreground">
                            {r.credentials_review === "approved" ? t("Approved##status") : r.credentials_review === "rejected" ? t("Rejected##status") : t("Waiting for review")}
                          </div>
                        </>
                      ) : <span className="text-muted-foreground">{t("None##credentials")}</span>}
                    </TableCell>
                    <TableCell>
                      {r.is_published ? (
                        <span className="inline-flex items-center rounded-full bg-success-surface px-2.5 py-0.5 text-xs font-medium text-success-text">{t("Published##status")}</span>
                      ) : (
                        <span className="inline-flex items-center rounded-full bg-neutral-surface px-2.5 py-0.5 text-xs font-medium text-neutral-text">{t("Draft##status")}</span>
                      )}
                    </TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </div>
    </OfficeDashboardLayout>
  )
}
