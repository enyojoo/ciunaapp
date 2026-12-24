"use client"
import * as React from "react"
import { Plus, Trash2 } from "@ciuna/ui-web"
import { Banner, Button, ConfirmDialog, Field, Input, LANGUAGE_LABELS, LanguageTabs, SidePanel, Textarea } from "@ciuna/ui-web"
import { Group, ListRow } from "@/components/money/ui"
import { api, ApiError } from "@/lib/api"
import { useErrorText, useT } from "@/lib/i18n"
import { LOCALE_LIST } from "@/locales"
import type { SavedReply } from "./format"

/** Write a reply once per language; in a chat the one for the customer's language is inserted. */
export function SavedRepliesPanel({ open, onOpenChange, replies, defaultLanguage, onChanged }: { open: boolean; onOpenChange: (o: boolean) => void; replies: SavedReply[]; defaultLanguage: string; onChanged: () => Promise<unknown> }) {
  const { t } = useT()
  const errText = useErrorText()
  // null: the list; "new" or an id: the form
  const [editing, setEditing] = React.useState<string | null>(null)
  const [title, setTitle] = React.useState("")
  const [bodies, setBodies] = React.useState<Record<string, string>>({})
  const [lang, setLang] = React.useState(defaultLanguage)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [removing, setRemoving] = React.useState(false)
  React.useEffect(() => { if (!open) setEditing(null) }, [open])

  const languages = [defaultLanguage, ...LOCALE_LIST.filter((l) => l !== defaultLanguage)]
  const filled = Object.fromEntries(languages.map((l) => [l, Boolean(bodies[l]?.trim())]))
  const canSave = Boolean(title.trim()) && Object.values(filled).some(Boolean)

  function edit(reply: SavedReply | null) {
    setEditing(reply?.id ?? "new"); setTitle(reply?.title ?? ""); setBodies(reply?.bodies ?? {}); setLang(defaultLanguage); setError(null)
  }
  async function run(request: () => Promise<unknown>) {
    setBusy(true); setError(null)
    try { await request(); await onChanged(); setEditing(null) } catch (e) { setError(errText(e instanceof ApiError ? e.code : undefined)) } finally { setBusy(false); setRemoving(false) }
  }
  const save = () => run(() => api(editing === "new" ? "/api/merchant/saved-replies" : `/api/merchant/saved-replies/${editing}`, { method: editing === "new" ? "POST" : "PATCH", json: { title, bodies } }))

  return (
    <SidePanel
      open={open}
      onOpenChange={onOpenChange}
      title={t(editing === "new" ? "replies.new" : editing ? "replies.edit" : "replies.title")}
      description={editing ? undefined : t("replies.lead")}
      footer={editing ? (
        <>
          {editing !== "new" ? <Button variant="danger-quiet" onClick={() => setRemoving(true)}><Trash2 aria-hidden />{t("action.remove")}</Button> : null}
          <Button variant="secondary" onClick={() => setEditing(null)} disabled={busy}>{t("action.cancel")}</Button>
          <Button onClick={() => void save()} busy={busy} disabled={!canSave}>{t("action.save")}</Button>
        </>
      ) : <Button size="lg" className="w-full" onClick={() => edit(null)}><Plus aria-hidden />{t("replies.add")}</Button>}
    >
      {editing ? (
        <div className="space-y-4">
          {error ? <Banner tone="destructive" title={error} /> : null}
          <Field label={t("replies.name")} hint={t("replies.name.hint")}><Input maxLength={60} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
          <LanguageTabs languages={languages} defaultLanguage={defaultLanguage} active={lang} onChange={setLang} filled={filled} />
          <Field label={t("replies.text", { language: LANGUAGE_LABELS[lang] ?? lang })}><Textarea rows={4} maxLength={500} value={bodies[lang] ?? ""} onChange={(e) => setBodies((b) => ({ ...b, [lang]: e.target.value }))} /></Field>
        </div>
      ) : replies.length ? (
        <Group className="rounded-[20px] border border-hairline">
          {replies.map((r) => <ListRow key={r.id} title={r.title} meta={Object.keys(r.bodies).map((l) => l.toUpperCase()).join(", ")} chevron onClick={() => edit(r)} />)}
        </Group>
      ) : (
        <p className="text-sm text-ink-2">{t("replies.empty")}</p>
      )}
      <ConfirmDialog open={removing} onOpenChange={setRemoving} title={t("replies.remove.q")} confirmLabel={t("action.remove")} cancelLabel={t("action.cancel")} destructive busy={busy} onConfirm={() => void run(() => api(`/api/merchant/saved-replies/${editing}`, { method: "DELETE" }))} />
    </SidePanel>
  )
}
