"use client"

import { useCallback, useEffect, useState } from "react"
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { PageHeader } from "@/components/office/page-header"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Skeleton } from "@/components/ui/skeleton"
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
            {slides.map((s, i) => (
              <div key={s.id} className="space-y-3 rounded-lg border bg-card p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Switch checked={s.active} onCheckedChange={(v) => edit(i, { active: v })} aria-label="Active" />
                    <span className="text-sm font-medium">Slide {i + 1}</span>
                  </div>
                  <div className="flex gap-1">
                    <Button variant="outline" size="icon" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></Button>
                    <Button variant="outline" size="icon" aria-label="Move down" disabled={i === slides.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></Button>
                    <Button variant="outline" size="icon" aria-label="Delete slide" onClick={() => setSlides(slides.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {LANGS.map(([code, name]) => (
                    <div key={code} className="space-y-1.5 rounded-md border p-3">
                      <Label>{name}{code === "en" ? " (required)" : ""}</Label>
                      <Input placeholder="Headline" value={s.title[code] || ""} onChange={(e) => edit(i, { title: { ...s.title, [code]: e.target.value } })} maxLength={60} />
                      <Input placeholder="One line" value={s.body[code] || ""} onChange={(e) => edit(i, { body: { ...s.body, [code]: e.target.value } })} maxLength={90} />
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <Label>Opens (optional app path, e.g. /referrals or /hub/food)</Label>
                  <Input value={s.href || ""} onChange={(e) => edit(i, { href: e.target.value })} />
                </div>
              </div>
            ))}
            <div className="flex flex-wrap items-center gap-3">
              <Button variant="outline" disabled={slides.length >= 6} onClick={() => setSlides([...slides, blank()])}><Plus className="mr-1.5 h-4 w-4" />Add slide</Button>
              <Button disabled={saving} onClick={() => void save()}>{saving ? "Saving…" : "Save"}</Button>
              {msg ? <span className={msg.ok ? "text-sm text-green-700" : "text-sm text-red-700"} role="status">{msg.text}</span> : null}
            </div>
          </div>
        )}
      </div>
    </OfficeDashboardLayout>
  )
}
