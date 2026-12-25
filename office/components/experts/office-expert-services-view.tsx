"use client"

import { useOnReturn } from "@/components/office/page-shown"
import { useCallback, useEffect, useMemo, useState } from "react"
import Link from "next/link"
import { BriefcaseBusiness, Plus, RefreshCw } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Sheet } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { ServicePhoto, ServicePhotoField } from "@/components/experts/service-photo-field"
import { ExpertServiceScheduleEditor } from "@/components/experts/expert-service-schedule-editor"
import { ExpertsTabs } from "@/components/experts/experts-tabs"
import { officeFetch } from "@/lib/api-client"
import { rich } from "@/components/merchants/record-ui"
import { useOfficeData } from "@/hooks/use-office-data"
import { formatCurrencySymbolOnly } from "@/utils/currency"
import { t } from "@/lib/i18n"

type ExpertProfilePick = { id: string; display_name: string; slug: string | null }

type ExpertServiceRow = {
  id: string
  expert_profile_id: string
  title: string
  short_description: string | null
  image_url?: string | null
  fulfillment_type?: string | null
  sort_order: number
  is_published: boolean
  pricing_type: string
  hourly_rate: number | null
  hourly_currency: string | null
  fixed_amount: number | null
  fixed_currency: string | null
  package_label: string | null
  default_duration_minutes?: number | null
  min_session_minutes?: number | null
  max_session_minutes?: number | null
  updated_at: string
  expert_profile: ExpertProfilePick | null
  upcoming_slots?: number
}

function Pill({ children, className }: { children: React.ReactNode; className: string }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${className}`}>{children}</span>
}

function pricingSummary(s: ExpertServiceRow): string {
  if (s.pricing_type === "quote") return t("Quote##pricing")
  if (s.pricing_type === "hourly" && s.hourly_rate != null && s.hourly_currency)
    return t("{price}/hr", { price: formatCurrencySymbolOnly(Number(s.hourly_rate), s.hourly_currency) })
  if (s.pricing_type === "fixed" && s.fixed_amount != null && s.fixed_currency)
    return formatCurrencySymbolOnly(Number(s.fixed_amount), s.fixed_currency)
  return t(`${s.pricing_type}##pricing`)
}

export function OfficeExpertServicesView() {
  const { data: officeData } = useOfficeData()
  const currencyList = useMemo(() => {
    const raw = officeData?.currencies?.filter((c: { code?: string; status?: string }) => c?.code && c.status !== "inactive") ?? []
    return raw.length ? raw : [{ code: "USD", name: "US Dollar", flag_svg: "" }]
  }, [officeData])

  const [services, setServices] = useState<ExpertServiceRow[]>([])
  const [profiles, setProfiles] = useState<ExpertProfilePick[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [activeServiceId, setActiveServiceId] = useState<string | null>(null)
  const [activeProfileId, setActiveProfileId] = useState<string | null>(null)

  const [title, setTitle] = useState("")
  const [shortDescription, setShortDescription] = useState("")
  const [image, setImage] = useState<string | null>(null)
  const [fulfillmentType, setFulfillmentType] = useState("online")
  const [sortOrder, setSortOrder] = useState("0")
  const [pub, setPub] = useState(false)
  const [pricingType, setPricingType] = useState("quote")
  const [hourlyRate, setHourlyRate] = useState("")
  const [hourlyCur, setHourlyCur] = useState("USD")
  const [fixedAmt, setFixedAmt] = useState("")
  const [fixedCur, setFixedCur] = useState("USD")
  const [packageLabel, setPackageLabel] = useState("")
  const [defaultDur, setDefaultDur] = useState("")
  const [profileIdDraft, setProfileIdDraft] = useState("")

  const loadProfiles = useCallback(async () => {
    const res = await officeFetch("/api/admin/expert/profiles")
    if (!res.ok) return
    const j = await res.json()
    const list = (j.profiles || []) as { id: string; display_name: string; slug: string | null }[]
    setProfiles(
      list.map((p) => ({
        id: p.id,
        display_name: String(p.display_name || ""),
        slug: p.slug != null ? String(p.slug) : null,
      })),
    )
  }, [])

  const loadServices = useCallback(async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const res = await officeFetch("/api/admin/expert/services")
      if (!res.ok) throw new Error("load")
      const j = await res.json()
      setServices((j.services || []) as ExpertServiceRow[])
    } catch {
      setServices([])
      setLoadError(t("Could not load expert services."))
    } finally {
      setLoading(false)
    }
  }, [])

  useOnReturn(loadServices)
  useEffect(() => {
    void loadProfiles()
  }, [loadProfiles])

  useEffect(() => {
    void loadServices()
  }, [loadServices])

  const resetForm = () => {
    setActiveServiceId(null)
    setActiveProfileId(null)
    setTitle("")
    setShortDescription("")
    setImage(null)
    setFulfillmentType("online")
    setSortOrder("0")
    setPub(false)
    setPricingType("quote")
    setHourlyRate("")
    setHourlyCur("USD")
    setFixedAmt("")
    setFixedCur("USD")
    setPackageLabel("")
    setDefaultDur("")
    setProfileIdDraft("")
    setFormError(null)
  }

  const openCreate = () => {
    resetForm()
    setDialogOpen(true)
  }

  const openEdit = (s: ExpertServiceRow) => {
    setActiveServiceId(s.id)
    setActiveProfileId(s.expert_profile_id)
    setProfileIdDraft(s.expert_profile_id)
    setTitle(s.title)
    setShortDescription(s.short_description ?? "")
    setImage(s.image_url ?? null)
    setFulfillmentType(s.fulfillment_type ?? "online")
    setSortOrder(String(s.sort_order ?? 0))
    setPub(Boolean(s.is_published))
    setPricingType(s.pricing_type || "quote")
    setHourlyRate(s.hourly_rate != null ? String(s.hourly_rate) : "")
    setHourlyCur(s.hourly_currency ?? "USD")
    setFixedAmt(s.fixed_amount != null ? String(s.fixed_amount) : "")
    setFixedCur(s.fixed_currency ?? "USD")
    setPackageLabel(s.package_label ?? "")
    setDefaultDur(s.default_duration_minutes != null ? String(s.default_duration_minutes) : "")
    setDialogOpen(true)
  }

  const submitDetails = async () => {
    const pid = activeProfileId || profileIdDraft
    if (!pid.trim()) {
      setFormError(t("Choose an expert profile."))
      return
    }
    if (!title.trim()) {
      setFormError(t("Title is required."))
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const body: Record<string, unknown> = {
        title: title.trim(),
        short_description: shortDescription.trim() || null,
        image_url: image,
        fulfillment_type: fulfillmentType,
        sort_order: Number(sortOrder) || 0,
        is_published: pub,
        pricing_type: pricingType,
        package_label: packageLabel.trim() || null,
        default_duration_minutes: defaultDur.trim() ? Number(defaultDur) : null,
      }
      if (pricingType === "hourly") {
        body.hourly_rate = Number(hourlyRate)
        body.hourly_currency = hourlyCur.trim().toUpperCase()
      }
      if (pricingType === "fixed") {
        body.fixed_amount = Number(fixedAmt)
        body.fixed_currency = fixedCur.trim().toUpperCase()
      }

      if (activeServiceId && activeProfileId) {
        const res = await officeFetch(`/api/admin/expert/profiles/${activeProfileId}/services/${activeServiceId}`, {
          method: "PATCH",
          body: JSON.stringify(body),
        })
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error((err as { error?: string }).error || t("Save failed"))
        }
      } else {
        const res = await officeFetch(`/api/admin/expert/profiles/${pid}/services`, {
          method: "POST",
          body: JSON.stringify(body),
        })
        if (!res.ok) {
          const err = await res.json().catch(() => ({}))
          throw new Error((err as { error?: string }).error || t("Create failed"))
        }
        const j = await res.json()
        const svc = j.service as { id: string; expert_profile_id?: string }
        setActiveServiceId(svc.id)
        setActiveProfileId(String(svc.expert_profile_id || pid))
        setProfileIdDraft(String(svc.expert_profile_id || pid))
      }
      await loadServices()
    } catch (e) {
      setFormError(e instanceof Error ? e.message : t("Save failed"))
    } finally {
      setSaving(false)
    }
  }

  const deleteService = async () => {
    if (!activeServiceId || !activeProfileId) return
    const res = await officeFetch(`/api/admin/expert/profiles/${activeProfileId}/services/${activeServiceId}`, {
      method: "DELETE",
    })
    setConfirmDelete(false)
    if (!res.ok) {
      setFormError(t("Delete failed"))
      return
    }
    setDialogOpen(false)
    resetForm()
    await loadServices()
  }

  const scheduleEditorServiceId = activeServiceId || ""

  const profileLabel = useMemo(() => {
    const id = activeProfileId || profileIdDraft
    const p = profiles.find((x) => x.id === id)
    return p?.display_name || "-"
  }, [profiles, activeProfileId, profileIdDraft])

  return (
    <>
      <div className="space-y-6">
        <PageHeader
          title={t("Experts")}
          actions={
            <>
              <Button variant="outline" className="h-10" onClick={() => void loadServices()} disabled={loading}>
                <RefreshCw className="mr-1.5 h-4 w-4" aria-hidden />{t("Refresh")}
              </Button>
              <Button className="h-10" onClick={openCreate}><Plus className="mr-1.5 h-4 w-4" aria-hidden />{t("New service")}</Button>
            </>
          }
        />

        <ExpertsTabs />

        {loadError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-destructive-surface px-3 py-2 text-sm text-destructive-text" role="alert">
            <span>{loadError}</span>
            <Button variant="outline" className="h-9" onClick={() => void loadServices()}>{t("Retry")}</Button>
          </div>
        ) : null}

        <Card className="gap-0 overflow-hidden py-0">
          {loading && services.length === 0 ? (
            <div className="space-y-2 p-4" aria-busy="true" aria-label={t("Loading services")}>
              <Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" />
            </div>
          ) : services.length === 0 ? (
            !loadError && (
              <EmptyState
                icon={BriefcaseBusiness}
                title={t("No services yet")}
                hint={t("Create an expert profile first, then add a service here or from the profile page.")}
                action={<Button className="h-10" onClick={openCreate}><Plus className="mr-1.5 h-4 w-4" aria-hidden />{t("New service")}</Button>}
              />
            )
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-40">{t("Service")}</TableHead>
                  <TableHead className="min-w-40">{t("Expert")}</TableHead>
                  <TableHead>{t("Fulfillment##format")}</TableHead>
                  <TableHead className="text-right">{t("Price")}</TableHead>
                  <TableHead>{t("Availability")}</TableHead>
                  <TableHead>{t("Status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {services.map((s) => (
                  <RecordRow key={s.id} data-state={dialogOpen && activeServiceId === s.id ? "selected" : undefined} onOpen={() => openEdit(s)}>
                    <TableCell className="font-medium" title={s.title}><div className="flex items-center gap-3"><ServicePhoto src={s.image_url} /><span className="min-w-0 break-words">{s.title}</span></div></TableCell>
                    <TableCell>
                      {s.expert_profile?.display_name ?? "-"}
                      {s.expert_profile?.slug ? (
                        <span className="ml-2 font-mono text-xs text-muted-foreground">/{s.expert_profile.slug}</span>
                      ) : null}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-sm capitalize text-muted-foreground">
                      {t(`${(s.fulfillment_type || "online").replace("_", " ")}##fulfillment`)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-right text-sm tabular-nums">{pricingSummary(s)}</TableCell>
                    <TableCell>
                      {s.is_published && s.pricing_type !== "quote" && (s.upcoming_slots ?? 0) === 0 ? (
                        <Pill className="bg-destructive-surface text-destructive-text">{t("No slots")}</Pill>
                      ) : (
                        <span className="whitespace-nowrap text-sm tabular-nums text-muted-foreground">
                          {t("{n} upcoming", { n: s.upcoming_slots ?? 0 })}
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap gap-1">
                        {s.is_published ? <Pill className="bg-success-surface text-success-text">{t("Published##status")}</Pill> : <Pill className="bg-neutral-surface text-neutral-text">{t("Draft##status")}</Pill>}
                        {s.pricing_type === "quote" ? <Pill className="bg-neutral-surface text-neutral-text">{t("Not bookable online")}</Pill> : null}
                      </div>
                    </TableCell>
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>

        <Sheet
          open={dialogOpen}
          onOpenChange={(o) => {
            setDialogOpen(o)
            if (!o) resetForm()
          }}
          size="lg"
          title={activeServiceId ? t("Edit expert service") : t("New expert service")}
          footer={
            <>
              {activeServiceId && activeProfileId ? (
                <Button type="button" variant="destructive" className="mr-auto h-10" onClick={() => setConfirmDelete(true)}>
                  {t("Delete service")}
                </Button>
              ) : null}
              <Button type="button" variant="outline" className="h-10" onClick={() => setDialogOpen(false)}>
                {t("Close")}
              </Button>
              <Button type="button" className="h-10" onClick={() => void submitDetails()} disabled={saving}>
                {saving ? t("Saving...") : activeServiceId ? t("Save details") : t("Create service")}
              </Button>
            </>
          }
        >
            <Tabs defaultValue="details" className="w-full">
              <TabsList className="grid h-auto w-full grid-cols-2">
                <TabsTrigger value="details">{t("Details & pricing")}</TabsTrigger>
                <TabsTrigger value="schedule" disabled={!activeServiceId}>
                  {t("Weekly availability")}
                </TabsTrigger>
              </TabsList>
              <TabsContent value="details" className="mt-4 space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="sv-profile">{t("Expert profile")}</Label>
                  <Select
                    value={activeProfileId || profileIdDraft || "__none__"}
                    onValueChange={(v) => {
                      if (activeServiceId) return
                      setProfileIdDraft(v === "__none__" ? "" : v)
                    }}
                    disabled={Boolean(activeServiceId)}
                  >
                    <SelectTrigger id="sv-profile">
                      <SelectValue placeholder={t("Choose profile")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">{t("Select a profile")}</SelectItem>
                      {profiles.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          {p.display_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {activeProfileId || profileIdDraft ? (
                    <p className="text-xs text-muted-foreground">
                      {t("Manual one-off slots:")}{" "}
                      <Link
                        href={`/experts/profiles/${activeProfileId || profileIdDraft}`}
                        className="text-primary-text underline"
                        onClick={() => setDialogOpen(false)}
                      >
                        {t("Open profile, Slots tab")}
                      </Link>
                    </p>
                  ) : null}
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sv-title">{t("Title")}</Label>
                  <Input id="sv-title" value={title} onChange={(e) => setTitle(e.target.value)} />
                </div>
                <ServicePhotoField id="sv-photo" value={image} onChange={setImage} />
                <div className="space-y-2">
                  <Label htmlFor="sv-desc">{t("Short description")}</Label>
                  <Textarea id="sv-desc" rows={2} value={shortDescription} onChange={(e) => setShortDescription(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sv-ful">{t("Fulfillment##format")}</Label>
                  <Select value={fulfillmentType} onValueChange={setFulfillmentType}>
                    <SelectTrigger id="sv-ful">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="online">{t("Online")}</SelectItem>
                      <SelectItem value="in_person">{t("In person")}</SelectItem>
                      <SelectItem value="both">{t("Both")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="sv-sort">{t("Sort order")}</Label>
                    <Input id="sv-sort" type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
                  </div>
                  <div className="flex items-center justify-between rounded-md border p-3 sm:self-end">
                    <span className="text-sm font-medium">{t("Published##label")}</span>
                    <Switch
                      aria-label={t("Published##label")}
                      checked={pub}
                      onCheckedChange={setPub}
                      disabled={pricingType === "quote"}
                    />
                  </div>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="sv-ptype">{t("Pricing type")}</Label>
                  <Select
                    value={pricingType}
                    onValueChange={(v) => {
                      setPricingType(v)
                      if (v === "quote") setPub(false)
                    }}
                  >
                    <SelectTrigger id="sv-ptype">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="hourly">{t("Hourly")}</SelectItem>
                      <SelectItem value="fixed">{t("Fixed package")}</SelectItem>
                      <SelectItem value="quote">{t("Quote (not bookable online)")}</SelectItem>
                    </SelectContent>
                  </Select>
                  {pricingType === "quote" ? (
                    <p className="text-xs text-muted-foreground">
                      {t("Quote services stay draft and have no online payment CTA. Use hourly or fixed to publish.")}
                    </p>
                  ) : null}
                </div>
                {pricingType === "hourly" ? (
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div className="space-y-2">
                      <Label htmlFor="sv-rate">{t("Hourly rate")}</Label>
                      <Input id="sv-rate" type="number" min={0} step="0.01" value={hourlyRate} onChange={(e) => setHourlyRate(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="sv-hcur">{t("Currency")}</Label>
                      <Select value={hourlyCur} onValueChange={setHourlyCur}>
                        <SelectTrigger id="sv-hcur">
                          <SelectValue placeholder={t("Select currency")} />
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
                      <Label htmlFor="sv-amt">{t("Amount")}</Label>
                      <Input id="sv-amt" type="number" min={0} step="0.01" value={fixedAmt} onChange={(e) => setFixedAmt(e.target.value)} />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="sv-fcur">{t("Currency")}</Label>
                      <Select value={fixedCur} onValueChange={setFixedCur}>
                        <SelectTrigger id="sv-fcur">
                          <SelectValue placeholder={t("Select currency")} />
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
                      <Label htmlFor="sv-pkg">{t("Package label")}</Label>
                      <Input id="sv-pkg" value={packageLabel} onChange={(e) => setPackageLabel(e.target.value)} />
                    </div>
                  </div>
                ) : null}
                <div className="space-y-2">
                  <Label htmlFor="sv-dur">{t("Default session length (minutes)")}</Label>
                  <Input
                    id="sv-dur"
                    type="number"
                    min={5}
                    step={5}
                    value={defaultDur}
                    onChange={(e) => setDefaultDur(e.target.value)}
                    placeholder={t("Used when splitting schedule ranges")}
                  />
                </div>
              </TabsContent>
              <TabsContent value="schedule" className="mt-4">
                {!activeServiceId ? (
                  <p className="text-sm text-muted-foreground">{t("Save the details first. Then you can set weekly hours and regenerate slots.")}</p>
                ) : (
                  <div className="space-y-2">
                    <p className="text-sm text-muted-foreground">
                      {rich(t("Availability for {expert}, service {service}"), { expert: <strong>{profileLabel}</strong>, service: <strong>{title || "-"}</strong> })}
                    </p>
                    <ExpertServiceScheduleEditor serviceId={scheduleEditorServiceId} onScheduleSaved={() => void loadServices()} />
                  </div>
                )}
              </TabsContent>
            </Tabs>

            {formError ? <p className="text-sm text-destructive-text" role="alert">{formError}</p> : null}
        </Sheet>

        <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>{t("Delete this service?")}</AlertDialogTitle>
              <AlertDialogDescription>{t("This also deletes its slots and schedule links. It cannot be undone.")}</AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>{t("Cancel")}</AlertDialogCancel>
              <AlertDialogAction onClick={(e) => { e.preventDefault(); void deleteService() }}>{t("Delete service")}</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </>
  )
}
