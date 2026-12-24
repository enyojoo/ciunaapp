"use client"

import { useCallback, useRef, useState } from "react"
import { Card, CardContent } from "@/components/ui/card"
import { EmptyState } from "@/components/office/empty-state"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { Switch } from "@/components/ui/switch"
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
import { Plus, Loader2, Store } from "lucide-react"

export type HubServiceLine = {
  id: string
  slug: string
  title: string
  short_description: string | null
  sort_order: number
  is_enabled: boolean
  /** Present once service-line-soon.sql has run. */
  coming_soon?: boolean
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
  }
}

function LinePill({ on }: { on: boolean }) {
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${on ? "bg-success-surface text-success-text" : "bg-neutral-surface text-neutral-text"}`}>
      {on ? t("Live##settings") : t("Off##settings")}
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
            <TableHead className="w-[96px]">{t("On Home")}</TableHead>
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
    setFormError(null)
    setEditingId(line.id)
    setForm(lineToForm(line))
    setEditOpen(true)
  }

  const openAdd = () => {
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
        is_enabled: form.is_enabled,
        ...(soonReady ? { coming_soon: form.coming_soon } : {}),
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
          is_enabled: form.is_enabled,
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

  const formFields = (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2 sm:col-span-2">
        <Label>{t("Title")}</Label>
        <Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label>{t("Short description")}</Label>
        <Textarea
          rows={3}
          value={form.short_description}
          onChange={(e) => setForm((f) => ({ ...f, short_description: e.target.value }))}
          placeholder={t("Shown under the title on the customer hub.")}
        />
      </div>
      <div className="space-y-2 sm:col-span-2">
        <Label>{t("Icon image")}</Label>
        <div className="flex flex-wrap items-center gap-3">
          {form.icon_url ? (
            <img src={form.icon_url} alt="" className="h-14 w-14 rounded-lg border object-cover" />
          ) : (
            <div className="flex h-14 w-14 items-center justify-center rounded-lg border bg-muted text-xs text-muted-foreground">
              {t("None##image")}
            </div>
          )}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <Input
              className="font-mono text-xs"
              placeholder={t("https://… or upload")}
              value={form.icon_url}
              onChange={(e) => setForm((f) => ({ ...f, icon_url: e.target.value }))}
            />
            <div>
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
            </div>
          </div>
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 border-y py-3 sm:col-span-2">
        <Label htmlFor="hub-line-enabled" className="text-sm font-semibold">{t("Show on Home")}</Label>
        <Switch id="hub-line-enabled" checked={form.is_enabled} onCheckedChange={(v) => setForm((f) => ({ ...f, is_enabled: v }))} />
      </div>
      {soonReady && editOpen && !form.is_enabled ? (
        <div className="flex items-center justify-between gap-3 sm:col-span-2">
          <Label htmlFor="hub-line-soon">{t("Show on Home as Soon")}</Label>
          <Switch id="hub-line-soon" checked={form.coming_soon} onCheckedChange={(v) => setForm((f) => ({ ...f, coming_soon: v }))} />
        </div>
      ) : null}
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
        <div className="w-44 overflow-hidden rounded-2xl border bg-card">
          <div className="flex h-28 items-center justify-center bg-primary-tint text-primary-text">
            {form.icon_url ? <img src={form.icon_url} alt="" className="h-16 w-16 object-contain" /> : <Store className="size-8" aria-hidden />}
          </div>
          <div className="space-y-0.5 p-3">
            <p className="min-w-0 break-words text-sm font-semibold">{form.title || t("Untitled")}</p>
            <p className="break-words text-xs text-muted-foreground">{form.short_description}</p>
          </div>
        </div>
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
                  <TableHead>{t("Status")}</TableHead>
                  <TableHead className="w-[96px]">{t("On Home")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lines.map((row) => (
                  <RecordRow key={row.id} data-state={editOpen && editingId === row.id ? "selected" : undefined} onOpen={() => { if (!listRefreshing) openEdit(row) }}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-2.5">
                        {row.icon_url ? <img src={row.icon_url} alt="" className="size-8 shrink-0 rounded-md border object-cover" /> : null}
                        {row.title}
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[min(100%,28rem)] min-w-0 break-words text-sm text-muted-foreground">
                      {row.short_description || "—"}
                    </TableCell>
                    <TableCell><LinePill on={row.is_enabled} /></TableCell>
                    <TableCell>
                      <Switch
                        checked={row.is_enabled}
                        aria-label={t("{title} shown on Home", { title: row.title })}
                        disabled={listRefreshing}
                        onCheckedChange={(v) => void patch(row.id, { is_enabled: v })}
                      />
                    </TableCell>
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
                {editing ? <LinePill on={editing.is_enabled} /> : null}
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
