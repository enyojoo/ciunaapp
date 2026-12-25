"use client"

import { useCallback, useRef, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { EmptyState } from "@/components/office/empty-state"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Sheet } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { Skeleton } from "@/components/ui/skeleton"
import { officeFetch } from "@/lib/api-client"
import { t } from "@/lib/i18n"
import { uploadHubServiceLineIcon } from "@/lib/upload-hub-assets"
import { Plus, Loader2, Store, Trash2 } from "lucide-react"
import { ServiceLineIcon, ServiceTilePreview } from "@/components/settings/service-line-icon"
import { DEFAULT_REGION, LIVE_REGIONS, hubServiceLineState } from "@ciuna/shared"
import { Chips, Country } from "@/components/records/record-ui"
import { localCountryName } from "@/lib/country-service"

type Translations = Record<string, { title?: string; short_description?: string }>
const LANGUAGES: [string, string][] = [["en", "English"], ["ru", "Русский"], ["fr", "Français"], ["es", "Español"], ["pt", "Português"], ["zh", "中文"]]
const DEFAULT = DEFAULT_REGION.code as string
const REGIONS = LIVE_REGIONS as readonly string[]
const REGION_NAMES: Record<string, string> = { RU: "Russia" }

export type HubServiceLine = {
  id: string
  slug: string
  title: string
  short_description: string | null
  sort_order: number
  is_enabled: boolean
  /** Present once service-line-soon.sql has run. */
  coming_soon?: boolean
  /** Both present once office-controls.sql has run. */
  translations?: Translations | null
  region_states?: Record<string, string> | null
  grid_kind: string
  route_path: string | null
  href: string | null
  icon_url: string | null
  icon_key: string | null
  updated_at?: string
}

const emptyForm = {
  slug: "",
  title: "",
  short_description: "",
  sort_order: "0",
  is_enabled: true,
  coming_soon: false,
  grid_kind: "hub_category" as string,
  route_path: "",
  href: "",
  icon_url: "",
  translations: {} as Translations,
  region_states: {} as Record<string, string>,
}

function lineToForm(line: HubServiceLine) {
  return {
    slug: line.slug,
    title: line.title,
    short_description: line.short_description ?? "",
    sort_order: String(line.sort_order),
    is_enabled: line.is_enabled,
    coming_soon: Boolean(line.coming_soon),
    grid_kind: line.grid_kind,
    route_path: line.route_path ?? "",
    href: line.href ?? "",
    icon_url: line.icon_url ?? "",
    translations: line.translations ?? {},
    region_states: line.region_states ?? {},
  }
}

type LineState = "live" | "soon" | "off"

function stateOf(line: { is_enabled: boolean; coming_soon?: boolean }): LineState {
  return line.is_enabled ? "live" : line.coming_soon ? "soon" : "off"
}

/** The two columns behind a state. `coming_soon` is left out until service-line-soon.sql has run. */
function stateFields(state: LineState, soonReady: boolean) {
  return { is_enabled: state === "live", ...(soonReady ? { coming_soon: state === "soon" } : {}) }
}

/** Live opens the service; Soon shows a dashed card that does nothing yet; Off hides it. */
function StateSelect({ id, value, soonReady, disabled, label, onChange }: { id?: string; value: LineState; soonReady: boolean; disabled?: boolean; label?: string; onChange: (s: LineState) => void }) {
  return (
    <Select value={value} disabled={disabled} onValueChange={(v) => onChange(v as LineState)}>
      <SelectTrigger id={id} aria-label={label} className="h-9 w-[156px] whitespace-nowrap">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="live">{t("Live##settings")}</SelectItem>
        {soonReady ? <SelectItem value="soon">{t("Coming soon")}</SelectItem> : null}
        <SelectItem value="off">{t("Off##settings")}</SelectItem>
      </SelectContent>
    </Select>
  )
}

function LinePill({ state }: { state: LineState }) {
  const tone = state === "live" ? "bg-success-surface text-success-text" : state === "soon" ? "bg-warning-surface text-warning-text" : "bg-neutral-surface text-neutral-text"
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tone}`}>
      {state === "live" ? t("Live##settings") : state === "soon" ? t("Coming soon") : t("Off##settings")}
    </span>
  )
}

function HubServiceLinesTableSkeleton() {
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("Service line")}</TableHead>
            <TableHead>{t("Description")}</TableHead>
            <TableHead>{t("Status")}</TableHead>
            <TableHead className="w-[156px]">{t("On Home")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {Array.from({ length: 6 }).map((_, i) => (
            <TableRow key={i}>
              <TableCell><Skeleton className="h-4 w-28" /></TableCell>
              <TableCell><Skeleton className="h-4 w-full max-w-xs" /></TableCell>
              <TableCell><Skeleton className="h-5 w-12 rounded-full" /></TableCell>
              <TableCell><Skeleton className="h-6 w-11 rounded-full" /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

export type HubServiceLinesManagerProps = {
  lines: HubServiceLine[]
  onReload: () => Promise<void>
  /** False until the first settings boot `loadAllData` run finishes (matches other tabs’ data timing). */
  settingsBootComplete: boolean
}

export function HubServiceLinesManager({ lines, onReload, settingsBootComplete }: HubServiceLinesManagerProps) {
  const [editOpen, setEditOpen] = useState(false)
  const soonReady = lines.some((l) => typeof l.coming_soon === "boolean")
  const wordsReady = lines.some((l) => l.translations !== undefined)
  const [lang, setLang] = useState("en")
  const [addOpen, setAddOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [saving, setSaving] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [listRefreshing, setListRefreshing] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const reloadList = useCallback(async () => {
    setListRefreshing(true)
    try {
      await onReload()
    } finally {
      setListRefreshing(false)
    }
  }, [onReload])

  const patch = async (id: string, body: Record<string, unknown>) => {
    const res = await officeFetch(`/api/admin/hub/service-lines/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error("patch")
    await reloadList()
  }

  const openEdit = (line: HubServiceLine) => {
    setLang("en")
    setFormError(null)
    setEditingId(line.id)
    setForm(lineToForm(line))
    setEditOpen(true)
  }

  const openAdd = () => {
    setLang("en")
    setFormError(null)
    setEditingId(null)
    setForm({ ...emptyForm })
    setAddOpen(true)
  }

  const closeDialogs = () => {
    setEditOpen(false)
    setAddOpen(false)
    setEditingId(null)
    setFormError(null)
  }

  const saveEdit = async () => {
    if (!editingId) return
    setFormError(null)
    setSaving(true)
    try {
      const n = Number.parseInt(form.sort_order, 10)
      await patch(editingId, {
        slug: form.slug.trim(),
        title: form.title.trim(),
        short_description: form.short_description.trim() || null,
        sort_order: Number.isFinite(n) ? n : 0,
        ...stateFields(stateOf(form), soonReady),
        ...(wordsReady ? { translations: form.translations, region_states: form.region_states } : {}),
        grid_kind: form.grid_kind,
        route_path: form.route_path.trim() || null,
        href: form.href.trim() || null,
        icon_url: form.icon_url.trim() || null,
      })
      closeDialogs()
    } catch {
      setFormError(t("Save failed. Check slug is unique and fields are valid."))
    } finally {
      setSaving(false)
    }
  }

  const saveAdd = async () => {
    setFormError(null)
    if (!form.slug.trim()) {
      setFormError(t("Slug is required (e.g. food, mart)."))
      return
    }
    setSaving(true)
    try {
      const n = Number.parseInt(form.sort_order, 10)
      const res = await officeFetch("/api/admin/hub/service-lines", {
        method: "POST",
        body: JSON.stringify({
          slug: form.slug.trim(),
          title: form.title.trim() || "Untitled",
          short_description: form.short_description.trim() || null,
          sort_order: Number.isFinite(n) ? n : 0,
          ...stateFields(stateOf(form), soonReady),
        ...(wordsReady ? { translations: form.translations, region_states: form.region_states } : {}),
          grid_kind: form.grid_kind,
          route_path: form.route_path.trim() || null,
          href: form.href.trim() || null,
          icon_url: form.icon_url.trim() || null,
        }),
      })
      if (!res.ok) {
        const j = await res.json().catch(() => ({}))
        setFormError(typeof j.error === "string" ? j.error : t("Create failed."))
        return
      }
      await reloadList()
      closeDialogs()
    } catch {
      setFormError(t("Create failed."))
    } finally {
      setSaving(false)
    }
  }

  const onPickIcon = async (file: File | null) => {
    if (!file) return
    setFormError(null)
    setUploading(true)
    try {
      const url = await uploadHubServiceLineIcon(file)
      setForm((f) => ({ ...f, icon_url: url }))
    } catch (e) {
      setFormError(t(e instanceof Error ? e.message : "Upload failed."))
    } finally {
      setUploading(false)
    }
  }

  const words = (field: "title" | "short_description") => (lang === "en" ? form[field] : form.translations[lang]?.[field] ?? "")
  const setWords = (field: "title" | "short_description", value: string) =>
    setForm((f) => (lang === "en" ? { ...f, [field]: value } : { ...f, translations: { ...f.translations, [lang]: { ...f.translations[lang], [field]: value } } }))

  const formFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      {wordsReady ? (
        <div className="space-y-2 sm:col-span-2">
          <Chips label={t("Language of the wording")} value={lang} onChange={setLang} items={LANGUAGES.map(([value, label]) => ({ value, label }))} />
          {lang !== "en" ? <p className="text-xs text-muted-foreground">{t("Leave empty to use the app's own translation.")}</p> : null}
        </div>
      ) : null}
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="hub-line-title">{t("Title")}</Label>
        <Input id="hub-line-title" lang={lang} maxLength={60} value={words("title")} onChange={(e) => setWords("title", e.target.value)} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="hub-line-description">{t("Short description")}</Label>
        <Textarea id="hub-line-description" lang={lang} rows={3} maxLength={160} value={words("short_description")} onChange={(e) => setWords("short_description", e.target.value)} placeholder={t("Shown under the title on the customer hub.")} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label>{t("Icon image")}</Label>
        <div className="flex flex-wrap items-center gap-3">
          <ServiceLineIcon slug={form.slug} iconUrl={form.icon_url.trim()} />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Input
              className="font-mono text-xs"
              placeholder={t("https://… or upload")}
              value={form.icon_url}
              onChange={(e) => setForm((f) => ({ ...f, icon_url: e.target.value }))}
            />
            <div className="flex flex-wrap gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/svg+xml,.svg"
                className="sr-only"
                onChange={(e) => {
                  void onPickIcon(e.target.files?.[0] ?? null)
                  e.target.value = ""
                }}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {uploading ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    {t("Uploading…")}
                  </>
                ) : (
                  t("Upload JPG, PNG, WebP, or SVG")
                )}
              </Button>
              {form.icon_url ? (
                <Button type="button" variant="outline" size="sm" className="text-destructive-text" disabled={uploading} onClick={() => setForm((f) => ({ ...f, icon_url: "" }))}>
                  <Trash2 className="mr-1.5 size-4" aria-hidden />{t("Remove image")}
                </Button>
              ) : null}
            </div>
            <p className="text-xs text-muted-foreground">{form.icon_url ? t("Remove the image to go back to the icon Ciuna draws. Takes effect when you save.") : t("Without an image, the app shows this icon.")}</p>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-y py-3 sm:col-span-2">
        <Label htmlFor="hub-line-state" className="text-sm font-semibold">{t("On Home in {country}", { country: localCountryName(DEFAULT, REGION_NAMES[DEFAULT] ?? DEFAULT) })}</Label>
        <StateSelect id="hub-line-state" value={stateOf(form)} soonReady={soonReady} onChange={(v) => setForm((f) => ({ ...f, is_enabled: v === "live", coming_soon: v === "soon" }))} />
      </div>
      {wordsReady ? REGIONS.filter((r) => r !== DEFAULT).map((r) => (
        <div key={r} className="flex items-center justify-between gap-3 border-b pb-3 sm:col-span-2">
          <Label htmlFor={`hub-line-state-${r}`} className="text-sm font-semibold">{t("On Home in {country}", { country: localCountryName(r, REGION_NAMES[r] ?? r) })}</Label>
          <StateSelect id={`hub-line-state-${r}`} value={hubServiceLineState(form, r, DEFAULT)} soonReady={soonReady} onChange={(v) => setForm((f) => ({ ...f, region_states: { ...f.region_states, [r]: v } }))} />
        </div>
      )) : null}
      <div className="space-y-2 sm:col-span-2">
        <Label>{t("Route")}</Label>
        <Input
          className="font-mono text-sm"
          placeholder={t("/food/products or /send")}
          value={form.route_path}
          onChange={(e) => setForm((f) => ({ ...f, route_path: e.target.value }))}
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Preview")}</h3>
        <ServiceTilePreview slug={form.slug} iconUrl={form.icon_url.trim()} title={words("title") || form.title || t("Untitled")} description={words("short_description") || form.short_description} soon={stateOf(form) === "soon" ? t("Soon##tile") : undefined} />
      </div>
      <h3 className="pt-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground sm:col-span-2">{t("Setup")}</h3>
      <div className="space-y-2">
        <Label>{t("Slug")}</Label>
        <Input
          value={form.slug}
          onChange={(e) => setForm((f) => ({ ...f, slug: e.target.value }))}
          disabled={Boolean(editingId)}
          className="font-mono text-sm"
        />
        {editingId ? (
          <p className="text-xs text-muted-foreground">{t("Slug is fixed after create (links and hub routes depend on it).")}</p>
        ) : null}
      </div>
      <div className="space-y-2">
        <Label>{t("Sort order")}</Label>
        <Input
          type="number"
          value={form.sort_order}
          onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))}
        />
      </div>
      <div className="space-y-2">
        <Label>{t("Grid kind")}</Label>
        <Select value={form.grid_kind} onValueChange={(v) => setForm((f) => ({ ...f, grid_kind: v }))}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="hub_category">hub_category</SelectItem>
            <SelectItem value="app_link">app_link</SelectItem>
            <SelectItem value="external_url">external_url</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label>{t("href (external URL only)")}</Label>
        <Input
          className="font-mono text-sm"
          placeholder="https://…"
          value={form.href}
          onChange={(e) => setForm((f) => ({ ...f, href: e.target.value }))}
        />
      </div>
    </div>
  )

  const showSkeleton = !settingsBootComplete
  const showEmpty = settingsBootComplete && lines.length === 0
  const showTable = settingsBootComplete && lines.length > 0

  const editing = lines.find((l) => l.id === editingId) ?? null

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">{t("Controls the Home tile grid only: on or off, order, title and icon. Checkout, send and booking stay in the product.")}</p>
        <Button type="button" className="h-10" onClick={openAdd} disabled={!settingsBootComplete}>
          <Plus className="h-4 w-4" aria-hidden />
          {t("Add service line")}
        </Button>
      </div>
      <Card className="gap-0 overflow-hidden py-0">
      <CardContent className="px-0">
        {showSkeleton ? <HubServiceLinesTableSkeleton /> : null}

        {showTable ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("Service line")}</TableHead>
                  <TableHead className="min-w-[160px] max-w-[min(100%,28rem)]">{t("Description")}</TableHead>
                  {[DEFAULT, ...REGIONS.filter((r) => r !== DEFAULT)].map((r) => <TableHead key={r} className="min-w-[172px]"><Country code={r} name={localCountryName(r, REGION_NAMES[r] ?? r)} /></TableHead>)}
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.map((row) => (
                  <RecordRow key={row.id} data-state={editOpen && editingId === row.id ? "selected" : undefined} onOpen={() => { if (!listRefreshing) openEdit(row) }}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2.5">
                        <ServiceLineIcon slug={row.slug} iconUrl={row.icon_url} size={36} />
                        {row.title}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[min(100%,28rem)] min-w-0 break-words text-sm text-muted-foreground">
                      {row.short_description || "—"}
                    </TableCell>
                    <TableCell>
                      <StateSelect
                        value={stateOf(row)}
                        soonReady={soonReady}
                        disabled={listRefreshing}
                        label={t("{title} on Home", { title: row.title })}
                        onChange={(v) => void patch(row.id, stateFields(v, soonReady))}
                      />
                    </TableCell>
                    {REGIONS.filter((r) => r !== DEFAULT).map((r) => <TableCell key={r}><LinePill state={hubServiceLineState(row, r, DEFAULT)} /></TableCell>)}
                  </RecordRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : null}

        {showEmpty ? (
          <EmptyState icon={Store} title={t("No hub service lines yet")} hint={t("Add a line to show a tile on the customer Home screen.")} />
        ) : null}

        <Sheet
          open={editOpen || addOpen}
          onOpenChange={(o) => !o && closeDialogs()}
          title={
            addOpen ? t("Add hub service line") : (
              <span className="flex flex-wrap items-center gap-2">
                {editing?.title ?? t("Edit hub service line")}
                {editing ? <LinePill state={stateOf(editing)} /> : null}
              </span>
            )
          }
          bodyClassName="space-y-4"
          footer={
            <>
              <Button type="button" variant="outline" className="h-10" onClick={closeDialogs}>
                {t("Cancel")}
              </Button>
              {addOpen ? (
                <Button type="button" className="h-10" onClick={() => void saveAdd()} disabled={saving}>
                  {saving ? t("Creating…") : t("Create")}
                </Button>
              ) : (
                <Button type="button" className="h-10" onClick={() => void saveEdit()} disabled={saving}>
                  {saving ? t("Saving…") : t("Save")}
                </Button>
              )}
            </>
          }
        >
          {formFields}
          {formError ? <p role="alert" className="text-sm text-destructive-text">{formError}</p> : null}
        </Sheet>
      </CardContent>
      </Card>
    </div>
  )
}
