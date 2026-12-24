"use client"

import { useCallback, useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { api, formatDateTime, jsonBody } from "@/components/merchants/merchant-lib"
import { t } from "@/lib/i18n"

interface Note { id: string; body: string; created_at: string; author: string | null }

/**
 * Notes staff keep on one record. Customers and sellers never see them. Renders nothing until the notes table exists,
 * so no one types a note that cannot be saved.
 */
export function InternalNotes({ entityType, entityId, canWrite }: { entityType: "kyc" | "transaction"; entityId: string; canWrite: boolean }) {
  const [notes, setNotes] = useState<Note[] | null>(null)
  const [draft, setDraft] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const r = await api<{ available: boolean; notes: Note[] }>(`/api/admin/notes?entity_type=${entityType}&entity_id=${encodeURIComponent(entityId)}`)
    setNotes(r.ok && r.data.available === true ? r.data.notes : null)
  }, [entityType, entityId])
  useEffect(() => { setNotes(null); setDraft(""); setError(null); void load() }, [load])

  if (!notes) return null
  if (!canWrite && notes.length === 0) return null

  const add = async () => {
    setBusy(true); setError(null)
    const r = await api("/api/admin/notes", jsonBody("POST", { entity_type: entityType, entity_id: entityId, body: draft.trim() }))
    setBusy(false)
    if (!r.ok) return setError(r.error)
    setDraft("")
    await load()
  }

  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Internal notes")}</h3>
      {notes.length ? (
        <ul className="divide-y">
          {notes.map((n) => (
            <li key={n.id} className="py-2.5 text-sm">
              <p className="whitespace-pre-wrap break-words">{n.body}</p>
              <p className="text-xs text-muted-foreground">{[n.author, formatDateTime(n.created_at)].filter(Boolean).join(" · ")}</p>
            </li>
          ))}
        </ul>
      ) : null}
      {canWrite ? (
        <div className="space-y-2">
          <Textarea value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={2000} rows={2} aria-label={t("Add a note for staff")} placeholder={t("Add a note for staff")} />
          {error ? <p role="alert" className="text-sm text-destructive-text">{error}</p> : null}
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">{t("Only Office staff see notes.")}</p>
            <Button variant="outline" size="sm" disabled={busy || !draft.trim()} onClick={() => void add()}>{busy ? t("Saving…") : t("Add note")}</Button>
          </div>
        </div>
      ) : null}
    </section>
  )
}
