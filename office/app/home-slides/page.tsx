"use client"

import { useCallback, useEffect, useState } from "react"
import { ArrowDown, ArrowUp, Images, Plus, Trash2 } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { PageHeader } from "@/components/office/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Skeleton } from "@/components/ui/skeleton"
import { Card } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { RecordRow } from "@/components/office/record-row"
import { EmptyState } from "@/components/office/empty-state"
import { supabase } from "@/lib/supabase"
import { usePermissions } from "@/lib/permissions"

const KEY = "home_slides"
const LANGS = [
  ["en", "English"],
  ["ru", "Русский"],
  ["fr", "Français"],
  ["es", "Español"],
  ["pt", "Português"],
  ["zh", "中文"],
] as const

type Slide = { id: string; title: Record<string, string>; body: Record<string, string>; href?: string; active: boolean }

const blank = (): Slide => ({ id: `s${Date.now().toString(36)}`, title: { en: "", ru: "" }, body: { en: "", ru: "" }, href: "", active: true })

/** The Home hero in the app: a headline and one line per slide, in each language. No slides here means the app shows its built-in three. */
export default function HomeSlidesPage() {
  const { can } = usePermissions()
  const [slides, setSlides] = useState<Slide[] | null>(null)
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const [openId, setOpenId] = useState<string | null>(null)
  const openIndex = (slides || []).findIndex((s) => s.id === openId)
  const shown = useLastValue(openIndex >= 0 ? (slides as Slide[])[openIndex] : null)
  const load = useCallback(async () => {
    const { data } = await supabase.from("system_settings").select("value").eq("key", KEY).maybeSingle()
    try {
      const parsed = JSON.parse(String((data as { value?: string } | null)?.value || "[]"))
      setSlides(Array.isArray(parsed) ? parsed.map((s: Slide) => ({ ...s, active: s.active !== false })) : [])
    } catch {
      setSlides([])
    }
  }, [])
  useEffect(() => {
    void load()
  }, [load])

  const edit = (i: number, patch: Partial<Slide>) => setSlides((cur) => (cur || []).map((s, j) => (j === i ? { ...s, ...patch } : s)))
  const move = (i: number, d: number) =>
    setSlides((cur) => {
      const list = [...(cur || [])]
      const j = i + d
      if (j < 0 || j >= list.length) return list
      ;[list[i], list[j]] = [list[j], list[i]]
      return list
    })

  const add = () => {
    const slide = blank()
    setSlides((cur) => [...(cur || []), slide])
    setOpenId(slide.id)
  }

  const save = async () => {
    const list = slides || []
    const bad = list.find((s) => s.active && (!s.title.en?.trim() || !s.body.en?.trim()))
    if (bad) return setMsg({ ok: false, text: "Every active slide needs an English headline and line." })
    if (list.some((s) => s.href && !s.href.startsWith("/"))) return setMsg({ ok: false, text: "A link must start with / (an app path such as /referrals)." })
    setSaving(true)
    const clean = list.map((s) => ({
      ...s,
      title: Object.fromEntries(Object.entries(s.title).filter(([, v]) => v.trim())),
      body: Object.fromEntries(Object.entries(s.body).filter(([, v]) => v.trim())),
      href: s.href?.trim() || undefined,
    }))
    const { error } = await supabase
      .from("system_settings")
      .upsert({ key: KEY, value: JSON.stringify(clean), data_type: "json", category: "platform", is_active: true, updated_at: new Date().toISOString() }, { onConflict: "key" })
    setSaving(false)
    setMsg(error ? { ok: false, text: "Could not save. Try again." } : { ok: true, text: "Saved. The app shows it within a few minutes." })
  }

  return (
    <OfficeDashboardLayout>
      <div className="space-y-6">
        <PageHeader title="Home slides" description="The headline and one line on the Home hero. Up to six slides; with none, the app shows its built-in three." />
        {!can("settings.manage") ? (
          <p className="text-sm text-muted-foreground" role="alert">You don't have access to change Home slides.</p>
        ) : slides === null ? (
          <Skeleton className="h-40 w-full" />
        ) : (
          <div className="space-y-4">
            <Card className="gap-0 overflow-hidden py-0">
              {slides.length === 0 ? (
                <EmptyState icon={Images} title="No slides" hint="The app shows its built-in three until you add one." />
              ) : (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">Order</TableHead>
                      <TableHead>Headline</TableHead>
                      <TableHead>Opens</TableHead>
                      <TableHead className="w-20">Active</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {slides.map((s, i) => (
                      <RecordRow key={s.id} onOpen={() => setOpenId(s.id)}>
                        <TableCell className="tabular-nums">{i + 1}</TableCell>
                        <TableCell className="max-w-[24rem] truncate font-medium">{s.title.en || <span className="text-muted-foreground">No headline yet</span>}</TableCell>
                        <TableCell className="text-muted-foreground">{s.href || "Nothing"}</TableCell>
                        <TableCell>
                          <Switch checked={s.active} onCheckedChange={(v) => edit(i, { active: v })} aria-label={`Slide ${i + 1} active`} />
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-1">
                            <Button variant="outline" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
                            <Button variant="outline" size="icon" aria-label="Move down" disabled={i === slides.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
                            <Button variant="outline" size="icon" aria-label="Delete slide" onClick={() => setSlides(slides.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                          </div>
                        </TableCell>
                      </RecordRow>
                    ))}
                  </TableBody>
                </Table>
              )}
            </Card>
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="outline" disabled={slides.length >= 6} onClick={add}><Plus className="mr-1.5 h-4 w-4" />Add slide</Button>
              <Button disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save"}</Button>
              {msg ? <span className={msg.ok ? "text-sm text-success-text" : "text-sm text-destructive-text"} role="status">{msg.text}</span> : null}
            </div>
            <Sheet
              open={openIndex >= 0}
              onOpenChange={(o) => { if (!o) setOpenId(null) }}
              size="lg"
              title={openIndex >= 0 ? `Slide ${openIndex + 1}` : "Slide"}
              description="Changes are kept when you close this. Press Save on the page to publish them."
              bodyClassName="space-y-3"
              footer={<Button onClick={() => setOpenId(null)}>Done</Button>}
            >
              {shown ? (
                <>
                <div className="grid gap-3 sm:grid-cols-2">
                  {LANGS.map(([code, name]) => (
                    <div key={code} className="space-y-1.5 rounded-md border p-3">
                      <Label>{name}{code === "en" ? " (required)" : ""}</Label>
                      <Input aria-label={`${name} headline`} placeholder="Headline" value={shown.title[code] || ""} onChange={(e) => edit(openIndex, { title: { ...shown.title, [code]: e.target.value } })} maxLength={60} />
                      <Input aria-label={`${name} line`} placeholder="One line" value={shown.body[code] || ""} onChange={(e) => edit(openIndex, { body: { ...shown.body, [code]: e.target.value } })} maxLength={90} />
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="slide-href">Opens (optional app path, e.g. /referrals or /hub/food)</Label>
                  <Input id="slide-href" value={shown.href || ""} onChange={(e) => edit(openIndex, { href: e.target.value })} />
                </div>
                </>
              ) : null}
            </Sheet>
          </div>
        )}
      </div>
    </OfficeDashboardLayout>
  )
}
