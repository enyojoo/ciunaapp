"use client"

import { useCallback, useEffect, useMemo, useState } from "react"
import { CARRIER_GUIDE_DEFAULTS, GUIDE_KEYS, GUIDE_LANGS, GUIDE_MAX_LENGTH, type GuideLang, type GuideOverrides } from "@ciuna/shared"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Skeleton } from "@/components/ui/skeleton"
import { api, jsonBody } from "@/components/merchants/merchant-lib"
import { usePermissions } from "@/lib/permissions"
import { intlLocale, t, tn } from "@/lib/i18n"

const LANG_NAME: Record<GuideLang, string> = { en: "English", ru: "Русский", fr: "Français", es: "Español", zh: "中文", pt: "Português" }
const GROUPS: Array<{ id: string; title: string; match: (k: string) => boolean }> = [
  { id: "sheet", title: "Sheet (opens from Delivery and pickup)", match: (k) => k.startsWith("guide.sheet.") },
  { id: "yandex", title: "Yandex Go", match: (k) => k.startsWith("guide.yandex.") || k === "guide.carrier.yandex" },
  { id: "boxberry", title: "Boxberry", match: (k) => k.startsWith("guide.boxberry.") || k === "guide.carrier.boxberry" },
  { id: "own", title: "Courier of the seller", match: (k) => k.startsWith("guide.own.") },
]
const ERROR_TEXT: Record<string, string> = {
  GUIDE_TEXT_TOO_LONG: "A text is longer than {max} characters.",
  GUIDE_TEXT_INVALID: "A text is not valid. Use plain text.",
  GUIDE_LANG_INVALID: "A language is not valid.",
  GUIDE_KEY_INVALID: "A text key is not valid.",
}
const fieldId = (lang: GuideLang, key: string) => `${lang}:${key}`
const labelOf = (key: string) => key.replace(/^guide\./, "").replace(/\./g, " ")

/** Seller guides tab: edit the "How to send an order" text per language. Empty means the built-in text; one PUT carries only the changed fields. */
export function SellerGuidesManager() {
  const { can, ready } = usePermissions()
  const canEdit = can("catalog.manage")
  const [lang, setLang] = useState<GuideLang>("en")
  const [overrides, setOverrides] = useState<GuideOverrides>({})
  const [drafts, setDrafts] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)

  const load = useCallback(async () => {
    const res = await api<{ overrides: GuideOverrides }>("/api/admin/carrier-guides")
    if (res.ok) { setOverrides(res.data.overrides ?? {}); setLoadError(null) } else setLoadError(res.error)
    setLoading(false)
  }, [])
  useEffect(() => { void load() }, [load])

  const current = (l: GuideLang, key: string) => overrides[l]?.[key] ?? ""
  const valueOf = (l: GuideLang, key: string) => drafts[fieldId(l, key)] ?? current(l, key)
  const changed = useMemo(() => Object.entries(drafts).filter(([id, v]) => {
    const [l, ...k] = id.split(":")
    return v.trim() !== current(l as GuideLang, k.join(":")).trim()
  }), [drafts, overrides]) // eslint-disable-line react-hooks/exhaustive-deps
  const tooLong = changed.some(([, v]) => v.length > GUIDE_MAX_LENGTH)

  const setDraft = (l: GuideLang, key: string, v: string) => { setSaved(false); setError(null); setDrafts((d) => ({ ...d, [fieldId(l, key)]: v })) }
  const discard = () => { setDrafts({}); setError(null) }

  const save = async () => {
    const patch: Record<string, Record<string, string | null>> = {}
    for (const [id, v] of changed) {
      const [l, ...k] = id.split(":")
      ;(patch[l] ??= {})[k.join(":")] = v.trim() ? v.trim() : null
    }
    setSaving(true); setError(null); setSaved(false)
    const res = await api<{ overrides: GuideOverrides }>("/api/admin/carrier-guides", jsonBody("PUT", { patch }))
    setSaving(false)
    if (res.ok) { setDrafts({}); setSaved(true); await load() } else {
      const known = ERROR_TEXT[res.code ?? ""]
      setError(known ? t(known, { max: GUIDE_MAX_LENGTH }) : res.error)
    }
  }

  if (loading || !ready) return <Skeleton className="h-64 w-full" aria-busy="true" aria-label={t("Loading guides")} />
  const defaults = CARRIER_GUIDE_DEFAULTS[lang]
  const overrideCount = (l: GuideLang) => Object.values(overrides[l] ?? {}).filter(Boolean).length

  return (
    <div className="space-y-4">
      <div role="status" className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
        <b className="text-foreground">{t("Sellers see saved text within a minute.")}</b>{" "}
        {t("No app release is needed. A text left empty shows the built-in text in the seller's language. Each text can be up to {max} characters. Guides must say the buyer pays the carrier directly.", { max: GUIDE_MAX_LENGTH })}
      </div>
      {loadError ? <div role="alert" className="rounded-md border bg-destructive-surface p-3 text-sm text-destructive-text">{loadError}</div> : null}
      {!canEdit ? <div className="rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">{t("You can read the guides. Changing them needs the catalog manage permission.")}</div> : null}

      <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label={t("Language")}>
        {GUIDE_LANGS.map((l) => (
          <Button key={l} type="button" role="tab" aria-selected={lang === l} className="h-10" variant={lang === l ? "default" : "outline"} onClick={() => setLang(l)}>
            {l.toUpperCase()} · {LANG_NAME[l]}
            {overrideCount(l) ? <span className="ml-1 text-xs opacity-80">({overrideCount(l)})</span> : null}
          </Button>
        ))}
      </div>

      {lang === "ru" ? (
        <div role="note" className="rounded-md border bg-warning-surface p-3 text-sm text-warning-text">
          <b>{t("Draft, not approved.")}</b>{" "}
          {t("The built-in Russian guides are a draft until the owner approves them. Check the wording before relying on it.")}
        </div>
      ) : null}

      {GROUPS.map((g) => {
        const keys = GUIDE_KEYS.filter(g.match)
        return (
          <Card key={g.id}>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">{t(g.title)} · {LANG_NAME[lang]}</CardTitle>
              {lang === "ru" ? <Badge variant="secondary">{t("Draft##guide")}</Badge> : null}
            </CardHeader>
            <CardContent className="space-y-5">
              {keys.map((key) => {
                const id = `guide-${lang}-${key}`
                const value = valueOf(lang, key)
                const dirty = fieldId(lang, key) in drafts && value.trim() !== current(lang, key).trim()
                return (
                  <div key={key} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Label htmlFor={id} className={intlLocale() === "ru-RU" ? undefined : "capitalize"}>{t(labelOf(key))}{dirty ? <span className="ml-2 text-xs font-normal text-warning-text">{t("Unsaved")}</span> : null}</Label>
                      {canEdit && value ? <Button type="button" variant="ghost" size="sm" onClick={() => setDraft(lang, key, "")}>{t("Use built-in text")}</Button> : null}
                    </div>
                    <Textarea id={id} rows={2} value={value} readOnly={!canEdit} placeholder={defaults[key]} onChange={(e) => setDraft(lang, key, e.target.value)} aria-describedby={`${id}-ref`} />
                    <div className="flex items-start justify-between gap-3 text-xs text-muted-foreground">
                      <span id={`${id}-ref`}>{t("Built-in: {text}", { text: defaults[key] })}</span>
                      <span className={value.length > GUIDE_MAX_LENGTH ? "shrink-0 text-destructive-text" : "shrink-0"}>{value.length}/{GUIDE_MAX_LENGTH}</span>
                    </div>
                  </div>
                )
              })}
            </CardContent>
          </Card>
        )
      })}

      {canEdit && (changed.length > 0 || error || saved) ? (
        <div className="sticky bottom-4 flex flex-wrap items-center gap-3 rounded-md border bg-background p-3 shadow-sm">
          {error ? <span role="alert" className="text-sm text-destructive-text">{error}</span> : null}
          {saved && !error ? <span role="status" className="text-sm text-success-text">{t("Saved. Sellers will see it within a minute.")}</span> : null}
          {changed.length ? <span className="text-sm text-muted-foreground">{tn(changed.length, "{n} unsaved change", "{n} unsaved changes")}</span> : null}
          <span className="flex-1" />
          <Button type="button" variant="outline" className="h-10" onClick={discard} disabled={!changed.length || saving}>{t("Discard")}</Button>
          <Button type="button" className="h-10" onClick={save} disabled={!changed.length || saving || tooLong}>{saving ? t("Saving…") : t("Save")}</Button>
        </div>
      ) : null}
    </div>
  )
}
