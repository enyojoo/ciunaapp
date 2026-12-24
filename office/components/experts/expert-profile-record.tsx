"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { EXPERT_MAIN_CATEGORIES, normalizePublicSlug } from "@ciuna/shared"
import Link from "next/link"
import { ArrowLeft, CalendarClock, Plus, RefreshCw, Trash2 } from "lucide-react"
import { Sheet } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Textarea } from "@/components/ui/textarea"
import { ExpertCredentialsReview } from "@/components/experts/expert-credentials-review"
import { BLOCK, TitleWithStatus } from "@/components/merchants/record-ui"
import { ExpertServiceScheduleEditor } from "@/components/experts/expert-service-schedule-editor"
import { officeFetch } from "@/lib/api-client"
import { useOfficeData } from "@/hooks/use-office-data"
import { formatCurrencySymbolOnly } from "@/utils/currency"

type Profile = {
  id: string
  slug: string | null
  display_name: string
  headline: string | null
  bio: string | null
  is_published: boolean
  category: string
  /** One of EXPERT_MAIN_CATEGORIES; undefined when the column does not exist yet. */
  main_category?: string | null
  image_url: string | null
  service_area: string | null
  meeting_hint: string | null
}

type Service = {
  id: string
  title: string
  short_description: string | null
  fulfillment_type?: string
  sort_order: number
  is_published: boolean
  pricing_type: string
  hourly_rate: number | null
  hourly_currency: string | null
  fixed_amount: number | null
  fixed_currency: string | null
  package_label: string | null
}

type Slot = {
  id: string
  slot_start: string
  slot_end: string
  status: string
  source?: string
}

function Pill({ children, tone = "neutral" }: { children: React.ReactNode; tone?: "neutral" | "success" }) {
  const cls = tone === "success" ? "bg-success-surface text-success-text" : "bg-neutral-surface text-neutral-text"
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>{children}</span>
}

type PendingConfirm = { title: string; message: string; label: string; run: () => Promise<void> }

function localInputToIso(local: string): string {
  return new Date(local).toISOString()
}

type ExpertProfileRecordProps = { id: string } & (
  | { variant: "page"; onDeleted: () => void }
  | { variant: "sheet"; open: boolean; onClose: () => void; onChanged: () => void }
)

/**
 * One expert profile: identity, services, slots and credentials. Shown in a sheet over the profiles table, and on its own
 * page for direct links. Give it key={id} so its state starts fresh for each profile.
 */
export function ExpertProfileRecord(props: ExpertProfileRecordProps) {
  const { id } = props
  const sheet = props.variant === "sheet" ? props : null

  // the sheet opens on what needs a decision; the full page on the profile itself
  const [tab, setTab] = useState(sheet ? "credentials" : "profile")
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [savingProfile, setSavingProfile] = useState(false)
  const [profileError, setProfileError] = useState<string | null>(null)
  const [profileSaved, setProfileSaved] = useState(false)
  const [confirmAction, setConfirmAction] = useState<PendingConfirm | null>(null)
  const [confirmBusy, setConfirmBusy] = useState(false)
  const [svcError, setSvcError] = useState<string | null>(null)
  const [slotError, setSlotError] = useState<string | null>(null)

  const [services, setServices] = useState<Service[]>([])
  const [loadingServices, setLoadingServices] = useState(false)
  const [serviceDialog, setServiceDialog] = useState(false)
  const [editingService, setEditingService] = useState<Service | null>(null)
  const [savingService, setSavingService] = useState(false)

  const [selectedServiceId, setSelectedServiceId] = useState<string>("")
  const [slots, setSlots] = useState<Slot[]>([])
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [slotDialog, setSlotDialog] = useState(false)
  const [slotStartLocal, setSlotStartLocal] = useState("")
  const [slotEndLocal, setSlotEndLocal] = useState("")
  const [savingSlot, setSavingSlot] = useState(false)
  const [slotSubTab, setSlotSubTab] = useState<"schedule" | "manual">("schedule")
  const [slugTouched, setSlugTouched] = useState(true)

  const loadProfile = useCallback(async (quiet?: boolean) => {
    if (!id) return
    if (!quiet) setLoading(true)
    try {
      const res = await officeFetch(`/api/admin/expert/profiles/${id}`)
      if (res.status === 404) {
        setProfile(null)
        return
      }
      if (!res.ok) throw new Error("profile")
      const j = await res.json()
      setProfile(j.profile as Profile)
    } catch {
      setProfile(null)
    } finally {
      setLoading(false)
    }
  }, [id])

  const loadServices = useCallback(async () => {
    if (!id) return
    setLoadingServices(true)
    try {
      const res = await officeFetch(`/api/admin/expert/profiles/${id}/services`)
      if (!res.ok) throw new Error("svc")
      const j = await res.json()
      const list = (j.services || []) as Service[]
      setServices(list)
      setSelectedServiceId((prev) => {
        if (prev && list.some((s) => s.id === prev)) return prev
        return list[0]?.id ?? ""
      })
    } catch {
      setServices([])
    } finally {
      setLoadingServices(false)
    }
  }, [id])

  const loadSlots = useCallback(async () => {
    if (!selectedServiceId) {
      setSlots([])
      return
    }
    setLoadingSlots(true)
    try {
      const res = await officeFetch(`/api/admin/expert/services/${selectedServiceId}/slots`)
      if (!res.ok) throw new Error("slots")
      const j = await res.json()
      setSlots((j.slots || []) as Slot[])
    } catch {
      setSlots([])
    } finally {
      setLoadingSlots(false)
    }
  }, [selectedServiceId])

  useEffect(() => {
    void loadProfile()
  }, [loadProfile])

  useEffect(() => {
    if (tab === "services" || tab === "slots") void loadServices()
  }, [tab, loadServices])

  useEffect(() => {
    if (tab !== "slots") return
    void loadSlots()
  }, [tab, loadSlots, selectedServiceId])

  const [form, setForm] = useState<Partial<Profile>>({})

  useEffect(() => {
    if (profile) {
      setForm(profile)
      setSlugTouched(true)
    }
  }, [profile])

  const saveProfile = async () => {
    if (!id || !profile) return
    const slugNorm = normalizePublicSlug(String(form.slug ?? ""))
    if (!slugNorm) {
      setProfileError("Set a URL slug.")
      return
    }
    setSavingProfile(true)
    setProfileError(null)
    setProfileSaved(false)
    try {
      const res = await officeFetch(`/api/admin/expert/profiles/${id}`, {
        method: "PATCH",
        body: JSON.stringify({
          display_name: form.display_name,
          slug: String(form.slug ?? "").trim() || undefined,
          headline: form.headline,
          bio: form.bio,
          category: form.category,
          ...("main_category" in profile ? { main_category: form.main_category || null } : {}),
          image_url: form.image_url,
          service_area: form.service_area,
          meeting_hint: form.meeting_hint,
          is_published: form.is_published,
        }),
      })
      if (!res.ok) throw new Error("patch")
      await loadProfile(true)
      setProfileSaved(true)
      sheet?.onChanged()
    } catch {
      setProfileError("Could not save the profile. Try again.")
    } finally {
      setSavingProfile(false)
    }
  }

  const openEditService = (s: Service) => {
    setSvcError(null)
    setEditingService(s)
    setServiceDialog(true)
  }

  const ServiceForm = () => {
    const { data: officeData } = useOfficeData()
    const currencyList = useMemo(() => {
      const raw = officeData?.currencies?.filter((c: { code?: string; status?: string }) => c?.code && c.status !== "inactive") ?? []
      return raw.length ? raw : [{ code: "USD", name: "US Dollar", flag_svg: "" }]
    }, [officeData])

    const [title, setTitle] = useState(editingService?.title ?? "")
    const [shortDescription, setShortDescription] = useState(editingService?.short_description ?? "")
    const [fulfillmentType, setFulfillmentType] = useState(editingService?.fulfillment_type ?? "online")
    const [sortOrder, setSortOrder] = useState(String(editingService?.sort_order ?? 0))
    const [pub, setPub] = useState(Boolean(editingService?.is_published))
    const [pricingType, setPricingType] = useState(editingService?.pricing_type ?? "quote")
    const [hourlyRate, setHourlyRate] = useState(editingService?.hourly_rate != null ? String(editingService.hourly_rate) : "")
    const [hourlyCur, setHourlyCur] = useState(editingService?.hourly_currency ?? "USD")
    const [fixedAmt, setFixedAmt] = useState(editingService?.fixed_amount != null ? String(editingService.fixed_amount) : "")
    const [fixedCur, setFixedCur] = useState(editingService?.fixed_currency ?? "USD")
    const [packageLabel, setPackageLabel] = useState(editingService?.package_label ?? "")

    const submit = async () => {
      setSavingService(true)
      setSvcError(null)
      try {
        const body: Record<string, unknown> = {
          title: title.trim() || "Service",
          short_description: shortDescription.trim() || null,
          fulfillment_type: fulfillmentType,
          sort_order: Number(sortOrder) || 0,
          is_published: pub,
          pricing_type: pricingType,
        }
        if (pricingType === "hourly") {
          body.hourly_rate = Number(hourlyRate)
          body.hourly_currency = hourlyCur.trim().toUpperCase()
        }
        if (pricingType === "fixed") {
          body.fixed_amount = Number(fixedAmt)
          body.fixed_currency = fixedCur.trim().toUpperCase()
          body.package_label = packageLabel.trim() || null
        }
        const url = editingService
          ? `/api/admin/expert/profiles/${id}/services/${editingService.id}`
          : `/api/admin/expert/profiles/${id}/services`
        const res = await officeFetch(url, {
          method: editingService ? "PATCH" : "POST",
          body: JSON.stringify(body),
        })
        if (!res.ok) throw new Error("svc save")
        setServiceDialog(false)
        await loadServices()
      } catch {
        setSvcError("Could not save the service. Try again.")
      } finally {
        setSavingService(false)
      }
    }

    return (
      <div className="space-y-4 py-2">
        <div className="space-y-2">
          <Label htmlFor="sf-title">Title</Label>
          <Input id="sf-title" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sf-desc">Short description</Label>
          <Textarea id="sf-desc" value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} rows={2} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="sf-ful">Fulfillment</Label>
          <Select value={fulfillmentType} onValueChange={setFulfillmentType}>
            <SelectTrigger id="sf-ful">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="online">Online</SelectItem>
              <SelectItem value="in_person">In person</SelectItem>
              <SelectItem value="both">Both</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">How this session is delivered.</p>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="sf-sort">Sort order</Label>
            <Input id="sf-sort" type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
          </div>
          <div className="flex items-center justify-between rounded-md border p-3 sm:self-end">
            <span className="text-sm font-medium">Published</span>
            <Switch aria-label="Published" checked={pub} onCheckedChange={setPub} disabled={pricingType === "quote"} />
          </div>
        </div>
        <div className="space-y-2">
          <Label htmlFor="sf-ptype">Pricing type</Label>
          <Select
            value={pricingType}
            onValueChange={(v) => {
              setPricingType(v)
              if (v === "quote") setPub(false)
            }}
          >
            <SelectTrigger id="sf-ptype">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="hourly">Hourly</SelectItem>
              <SelectItem value="fixed">Fixed package</SelectItem>
              <SelectItem value="quote">Quote (not bookable online)</SelectItem>
            </SelectContent>
          </Select>
          {pricingType === "quote" ? (
            <p className="text-xs text-muted-foreground">
              Quote services stay draft and have no online payment CTA.
            </p>
          ) : null}
        </div>
        {pricingType === "hourly" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="sf-rate">Hourly rate</Label>
              <Input id="sf-rate" type="number" min={0} step="0.01" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sf-hcur">Currency</Label>
              <Select value={hourlyCur} onValueChange={setHourlyCur}>
                <SelectTrigger id="sf-hcur">
                  <SelectValue placeholder="Select currency" />
                </SelectTrigger>
                <SelectContent className="max-h-[220px] overflow-y-auto">
                  {currencyList.map((c: { code: string; name?: string; flag_svg?: string }) => (
                    <SelectItem key={c.code} value={c.code}>
                      <span className="inline-flex items-center gap-2">
                        {c.flag_svg ? (
                          <span className="h-4 w-4 shrink-0" dangerouslySetInnerHTML={{ __html: c.flag_svg }} />
                        ) : null}
                        <span>{c.code}</span>
                        {c.name ? <span className="text-muted-foreground">{c.name}</span> : null}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        ) : null}
        {pricingType === "fixed" ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="sf-amt">Amount</Label>
              <Input id="sf-amt" type="number" min={0} step="0.01" value={fixedAmt} onChange={(e) => setFixedAmt(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="sf-fcur">Currency</Label>
              <Select value={fixedCur} onValueChange={setFixedCur}>
                <SelectTrigger id="sf-fcur">
                  <SelectValue placeholder="Select currency" />
                </SelectTrigger>
                <SelectContent className="max-h-[220px] overflow-y-auto">
                  {currencyList.map((c: { code: string; name?: string; flag_svg?: string }) => (
                    <SelectItem key={c.code} value={c.code}>
                      <span className="inline-flex items-center gap-2">
                        {c.flag_svg ? (
                          <span className="h-4 w-4 shrink-0" dangerouslySetInnerHTML={{ __html: c.flag_svg }} />
                        ) : null}
                        <span>{c.code}</span>
                        {c.name ? <span className="text-muted-foreground">{c.name}</span> : null}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="sf-pkg">Package label</Label>
              <Input id="sf-pkg" value={packageLabel} onChange={(e) => setPackageLabel(e.target.value)} />
            </div>
          </div>
        ) : null}
        {svcError ? <p className="text-sm text-destructive-text" role="alert">{svcError}</p> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="outline" className="h-10" onClick={() => setServiceDialog(false)}>
            Cancel
          </Button>
          <Button className="h-10" onClick={() => void submit()} disabled={savingService || !title.trim()}>
            {savingService ? "Saving..." : editingService ? "Save service" : "Create service"}
          </Button>
        </div>
      </div>
    )
  }
  // ServiceForm is defined inside this page, so on its own it would be a new component on every render and lose what was typed
  // whenever the page state changes (for example when a save error appears). A stable wrapper keeps its fields mounted.
  const serviceFormLatest = useRef(ServiceForm)
  serviceFormLatest.current = ServiceForm
  const StableServiceForm = useRef(function StableServiceForm() {
    return serviceFormLatest.current()
  }).current


  const deleteService = async (serviceId: string) => {
    const res = await officeFetch(`/api/admin/expert/profiles/${id}/services/${serviceId}`, { method: "DELETE" })
    if (res.ok) await loadServices()
  }

  const createSlot = async () => {
    if (!selectedServiceId || !slotStartLocal || !slotEndLocal) return
    setSavingSlot(true)
    setSlotError(null)
    try {
      const res = await officeFetch(`/api/admin/expert/services/${selectedServiceId}/slots`, {
        method: "POST",
        body: JSON.stringify({
          slot_start: localInputToIso(slotStartLocal),
          slot_end: localInputToIso(slotEndLocal),
        }),
      })
      if (!res.ok) throw new Error("slot")
      setSlotDialog(false)
      setSlotStartLocal("")
      setSlotEndLocal("")
      await loadSlots()
    } catch {
      setSlotError("Could not create the slot. Check the times and try again.")
    } finally {
      setSavingSlot(false)
    }
  }

  const deleteSlot = async (slotId: string) => {
    if (!selectedServiceId) return
    const res = await officeFetch(`/api/admin/expert/services/${selectedServiceId}/slots/${slotId}`, { method: "DELETE" })
    if (res.ok) await loadSlots()
  }

  const selectedService = useMemo(() => services.find((s) => s.id === selectedServiceId) ?? null, [services, selectedServiceId])

  const deleteProfile = () =>
    setConfirmAction({
      title: "Delete this expert?",
      message: "This deletes the profile and all its services, slots and booking links. It cannot be undone.",
      label: "Delete profile",
      run: async () => {
        const res = await officeFetch(`/api/admin/expert/profiles/${id}`, { method: "DELETE" })
        if (!res.ok) return
        if (props.variant === "page") props.onDeleted()
        else {
          props.onClose()
          props.onChanged()
        }
      },
    })

  const tabs = profile ? (
        <Tabs value={tab} onValueChange={setTab}>
          <div className="max-w-full overflow-x-auto">
            <TabsList>
              <TabsTrigger value="credentials">Credentials</TabsTrigger>
              <TabsTrigger value="profile">Profile</TabsTrigger>
              <TabsTrigger value="services">Services</TabsTrigger>
              <TabsTrigger value="slots">Slots</TabsTrigger>
            </TabsList>
          </div>

          <TabsContent value="profile" className="mt-6">
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold">Identity and discovery</CardTitle>
                <p className="text-sm text-muted-foreground">What people see on the hub and in search.</p>
              </CardHeader>
              <CardContent className="max-w-xl space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="pf-name">Display name</Label>
                  <Input
                    id="pf-name"
                    value={form.display_name ?? ""}
                    onChange={(e) => {
                      const display_name = e.target.value
                      setForm((f) => ({
                        ...f,
                        display_name,
                        slug: slugTouched ? f.slug : normalizePublicSlug(display_name),
                      }))
                    }}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pf-slug">URL slug</Label>
                  <Input
                    id="pf-slug"
                    value={form.slug ?? ""}
                    onChange={(e) => {
                      setSlugTouched(true)
                      setForm((f) => ({ ...f, slug: e.target.value }))
                    }}
                    className="font-mono text-sm"
                  />
                  <p className="text-xs text-muted-foreground">Public URL: /experts/{normalizePublicSlug(String(form.slug ?? "")) || "your-slug"}</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pf-head">Headline</Label>
                  <Input id="pf-head" value={form.headline ?? ""} onChange={(e) => setForm((f) => ({ ...f, headline: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pf-bio">Bio</Label>
                  <Textarea id="pf-bio" value={form.bio ?? ""} onChange={(e) => setForm((f) => ({ ...f, bio: e.target.value }))} rows={4} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pf-main">Main category</Label>
                  {"main_category" in profile ? (
                    <Select value={form.main_category || ""} onValueChange={(v) => setForm((f) => ({ ...f, main_category: v }))}>
                      <SelectTrigger id="pf-main">
                        <SelectValue placeholder="Choose where this expert appears" />
                      </SelectTrigger>
                      <SelectContent>
                        {EXPERT_MAIN_CATEGORIES.map((c) => (
                          <SelectItem key={c.id} value={c.id}>
                            {c.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <p className="text-sm text-muted-foreground">Run expert-main-category.sql to turn this on.</p>
                  )}
                  <p className="text-xs text-muted-foreground">Where the expert appears in the apps (Experts, then What do you need?).</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pf-spec">Specialty</Label>
                  <Input id="pf-spec" value={form.category ?? ""} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} />
                  <p className="text-xs text-muted-foreground">Free text, for example &quot;Immigration consulting&quot;. Used in search; not a category.</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pf-img">Image URL</Label>
                  <Input id="pf-img" value={form.image_url ?? ""} onChange={(e) => setForm((f) => ({ ...f, image_url: e.target.value }))} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pf-loc">Location</Label>
                  <Input id="pf-loc" value={form.service_area ?? ""} onChange={(e) => setForm((f) => ({ ...f, service_area: e.target.value }))} />
                  <p className="text-xs text-muted-foreground">Shown on the public profile (no &quot;Area:&quot; prefix).</p>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="pf-meet">Meeting hint</Label>
                  <Textarea id="pf-meet" value={form.meeting_hint ?? ""} onChange={(e) => setForm((f) => ({ ...f, meeting_hint: e.target.value }))} rows={2} />
                </div>
                <div className="flex items-center justify-between rounded-lg border p-3">
                  <div>
                    <p className="text-sm font-medium">Published</p>
                    <p className="text-xs text-muted-foreground">Experts must be published to appear on the hub.</p>
                  </div>
                  <Switch aria-label="Published" checked={Boolean(form.is_published)} onCheckedChange={(v) => setForm((f) => ({ ...f, is_published: v }))} />
                </div>
                {profileError ? <p className="text-sm text-destructive-text" role="alert">{profileError}</p> : null}
                {profileSaved && !profileError ? <p className="text-sm text-success-text" role="status">Profile saved.</p> : null}
                <div className="flex justify-end">
                  <Button className="h-10" onClick={() => void saveProfile()} disabled={savingProfile}>
                    {savingProfile ? "Saving..." : "Save profile"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="services" className="mt-6 space-y-4">
            <div className="flex justify-end">
              <Button
                className="h-10"
                onClick={() => {
                  setEditingService(null)
                  setSvcError(null)
                  setServiceDialog(true)
                }}
              >
                <Plus className="mr-1.5 h-4 w-4" aria-hidden />Add service
              </Button>
              <Sheet open={serviceDialog} onOpenChange={setServiceDialog} title={editingService ? "Edit service" : "New service"}>
                {serviceDialog ? <StableServiceForm key={editingService?.id ?? "new"} /> : null}
              </Sheet>
            </div>
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold">Services</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                {loadingServices ? (
                  <div className="space-y-2 p-4" aria-busy="true" aria-label="Loading services"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
                ) : services.length === 0 ? (
                  <EmptyState icon={Plus} title="No services yet" hint="Add a service to say what this expert offers." />
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Title</TableHead>
                        <TableHead>Fulfillment</TableHead>
                        <TableHead>Pricing</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {services.map((s) => (
                        <RecordRow key={s.id} onOpen={() => openEditService(s)}>
                          <TableCell className="font-medium" title={s.title}>{s.title}</TableCell>
                          <TableCell className="whitespace-nowrap text-sm capitalize text-muted-foreground">
                            {(s.fulfillment_type || "online").replace("_", " ")}
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-sm tabular-nums">
                            {s.pricing_type === "hourly" && s.hourly_rate != null && s.hourly_currency
                              ? `${formatCurrencySymbolOnly(Number(s.hourly_rate), s.hourly_currency)}/hr`
                              : s.pricing_type === "fixed" && s.fixed_amount != null && s.fixed_currency
                                ? formatCurrencySymbolOnly(Number(s.fixed_amount), s.fixed_currency)
                                : s.pricing_type}
                          </TableCell>
                          <TableCell>
                            <div className="flex flex-wrap gap-1">
                              {s.is_published ? <Pill tone="success">Published</Pill> : <Pill>Draft</Pill>}
                              {s.pricing_type === "quote" ? <Pill>Not bookable online</Pill> : null}
                            </div>
                          </TableCell>
                          <TableCell className="space-x-2 whitespace-nowrap text-right">
                            <Button
                              variant="ghost"
                              className="h-10 text-destructive-text"
                              aria-label={`Delete ${s.title}`}
                              onClick={() =>
                                setConfirmAction({
                                  title: "Delete this service?",
                                  message: "This also deletes all its slots. It cannot be undone.",
                                  label: "Delete service",
                                  run: () => deleteService(s.id),
                                })
                              }
                            >
                              Delete
                            </Button>
                          </TableCell>
                        </RecordRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="credentials" className="mt-6">
            <ExpertCredentialsReview profileId={id} />
          </TabsContent>

          <TabsContent value="slots" className="mt-6 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-base font-semibold">Offered times</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="space-y-2">
                    <Label htmlFor="sl-service">Service</Label>
                    <Select value={selectedServiceId || "__none__"} onValueChange={(v) => setSelectedServiceId(v === "__none__" ? "" : v)}>
                      <SelectTrigger id="sl-service" className="w-full sm:w-[280px]">
                        <SelectValue placeholder="Choose a service" />
                      </SelectTrigger>
                      <SelectContent>
                        {services.length === 0 ? <SelectItem value="__none__">No services</SelectItem> : null}
                        {services.map((s) => (
                          <SelectItem key={s.id} value={s.id}>
                            {s.title}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <Button variant="outline" className="h-10" onClick={() => void loadSlots()} disabled={!selectedServiceId || loadingSlots}>
                    <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden />Refresh
                  </Button>
                </div>
                {!selectedServiceId ? (
                  <EmptyState icon={CalendarClock} title="No service selected" hint="Add a service first, then pick it here to manage its slots." />
                ) : (
                  <Tabs value={slotSubTab} onValueChange={(v) => setSlotSubTab(v as "schedule" | "manual")}>
                    <TabsList>
                      <TabsTrigger value="schedule">Weekly schedule</TabsTrigger>
                      <TabsTrigger value="manual">Manual slots</TabsTrigger>
                    </TabsList>
                    <TabsContent value="schedule" className="mt-4">
                      <ExpertServiceScheduleEditor
                        serviceId={selectedServiceId}
                        onScheduleSaved={() => void loadSlots()}
                      />
                    </TabsContent>
                    <TabsContent value="manual" className="mt-4 space-y-4">
                      <div className="flex flex-wrap items-end gap-3">
                        <Button type="button" className="h-10" disabled={!selectedServiceId} onClick={() => { setSlotError(null); setSlotDialog(true) }}>
                          <Plus className="mr-1.5 h-4 w-4" aria-hidden />Add one-off slot
                        </Button>
                        <Dialog open={slotDialog} onOpenChange={setSlotDialog}>
                          <DialogContent>
                            <DialogHeader>
                              <DialogTitle>New slot{selectedService ? `: ${selectedService.title}` : ""}</DialogTitle>
                            </DialogHeader>
                            <div className="space-y-3 py-2">
                              <div className="space-y-2">
                                <Label htmlFor="sl-start">Start (local time)</Label>
                                <Input id="sl-start" type="datetime-local" value={slotStartLocal} onChange={(e) => setSlotStartLocal(e.target.value)} />
                              </div>
                              <div className="space-y-2">
                                <Label htmlFor="sl-end">End (local time)</Label>
                                <Input id="sl-end" type="datetime-local" value={slotEndLocal} onChange={(e) => setSlotEndLocal(e.target.value)} />
                              </div>
                            </div>
                            {slotError ? <p className="text-sm text-destructive-text" role="alert">{slotError}</p> : null}
                            <DialogFooter>
                              <Button variant="outline" className="h-10" onClick={() => setSlotDialog(false)}>
                                Cancel
                              </Button>
                              <Button className="h-10" onClick={() => void createSlot()} disabled={savingSlot || !slotStartLocal || !slotEndLocal}>
                                {savingSlot ? "Saving..." : "Create slot"}
                              </Button>
                            </DialogFooter>
                          </DialogContent>
                        </Dialog>
                      </div>
                      {loadingSlots ? (
                        <div className="space-y-2" aria-busy="true" aria-label="Loading slots"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>
                      ) : slots.length === 0 ? (
                        <EmptyState icon={CalendarClock} title="No slots yet" hint="Use the weekly schedule or add a one-off slot." />
                      ) : (
                        <Table>
                          <TableHeader>
                            <TableRow>
                              <TableHead>Start</TableHead>
                              <TableHead>End</TableHead>
                              <TableHead>Source</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead className="text-right">Actions</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {slots.map((sl) => (
                              <TableRow key={sl.id}>
                                <TableCell className="whitespace-nowrap text-xs">{new Date(sl.slot_start).toLocaleString()}</TableCell>
                                <TableCell className="whitespace-nowrap text-xs">{new Date(sl.slot_end).toLocaleString()}</TableCell>
                                <TableCell>
                                  <Pill>{sl.source || "manual"}</Pill>
                                </TableCell>
                                <TableCell>
                                  <Pill tone={sl.status === "booked" ? "success" : "neutral"}>{sl.status}</Pill>
                                </TableCell>
                                <TableCell className="text-right">
                                  <Button
                                    variant="ghost"
                                    className="h-10 text-destructive-text"
                                    aria-label={`Delete slot ${new Date(sl.slot_start).toLocaleString()}`}
                                    disabled={sl.status === "booked"}
                                    onClick={() =>
                                      setConfirmAction({
                                        title: "Remove this offered time?",
                                        message: "The slot will no longer be offered for booking.",
                                        label: "Remove slot",
                                        run: () => deleteSlot(sl.id),
                                      })
                                    }
                                  >
                                    Delete
                                  </Button>
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      )}
                    </TabsContent>
                  </Tabs>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
  ) : null

  const confirmDialog = (
        <AlertDialog open={!!confirmAction} onOpenChange={(o) => { if (!o && !confirmBusy) setConfirmAction(null) }}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{confirmAction?.title}</AlertDialogTitle>
              <AlertDialogDescription>{confirmAction?.message}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={confirmBusy}>Cancel</AlertDialogCancel>
              <AlertDialogAction
                disabled={confirmBusy}
                onClick={(e) => {
                  e.preventDefault()
                  const a = confirmAction
                  if (!a) return
                  setConfirmBusy(true)
                  void a.run().finally(() => { setConfirmBusy(false); setConfirmAction(null) })
                }}
              >
                {confirmBusy ? "Working..." : confirmAction?.label}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
  )

  const loadingBlock = (
    <div className="space-y-6" aria-busy="true" aria-label="Loading profile">
      <Skeleton className="h-8 w-64" />
      <Skeleton className="h-10 w-80" />
      <Skeleton className="h-96 w-full" />
    </div>
  )

  if (sheet) {
    return (
      <>
        <Sheet
          open={sheet.open}
          onOpenChange={(o) => { if (!o) sheet.onClose() }}
          size="lg"
          title={profile ? (
            <TitleWithStatus
              title={profile.display_name}
              status={<Pill tone={profile.is_published ? "success" : "neutral"}>{profile.is_published ? "Published" : "Draft"}</Pill>}
            />
          ) : "Expert profile"}
          description={profile ? [profile.headline, profile.category, profile.service_area].filter(Boolean).join(" · ") || undefined : undefined}
          footer={profile ? (
            <>
              <Button variant="destructive" className={BLOCK} onClick={deleteProfile}>
                <Trash2 className="mr-1.5 h-4 w-4" aria-hidden />Delete profile
              </Button>
              <Button variant="outline" className={BLOCK} asChild>
                <Link href={`/experts/profiles/${id}`}>Open full page</Link>
              </Button>
            </>
          ) : undefined}
        >
          {loading ? loadingBlock : profile ? tabs : <p className="text-sm text-muted-foreground">This expert profile could not be loaded.</p>}
        </Sheet>
        {confirmDialog}
      </>
    )
  }

  if (loading) return loadingBlock

  if (!profile) {
    return (
      <div className="space-y-6">
        <PageHeader title="Profile not found" description="This expert profile does not exist or was deleted." />
        <Button variant="outline" className="h-10" asChild>
          <Link href="/experts/profiles"><ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden />Back to profiles</Link>
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <Link href="/experts/profiles" className="inline-flex min-h-10 items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden />Profiles
      </Link>
      <PageHeader
        title={<span className="break-words">{profile.display_name}</span>}
        description={profile.headline || undefined}
        actions={
          <Button variant="destructive" className="h-10" onClick={deleteProfile}>
            <Trash2 className="mr-1.5 h-4 w-4" aria-hidden />Delete profile
          </Button>
        }
      />
      {tabs}
      {confirmDialog}
    </div>
  )
}
