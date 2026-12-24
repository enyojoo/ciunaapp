"use client"

import { useState } from "react"
import { PauseCircle } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { StatusBadge } from "@/components/ui/status-badge"
import { api, formatDateTime, jsonBody } from "@/components/merchants/merchant-lib"
import { holdsChanged, type TransferHold } from "@/lib/transfer-holds"
import { t } from "@/lib/i18n"

export const OnHoldBadge = () => <StatusBadge tone="warning">{t("On hold")}</StatusBadge>

/** Why a transfer is held, shown above its actions. */
export function HoldNotice({ hold }: { hold: TransferHold }) {
  return (
    <div role="status" className="flex gap-3 rounded-2xl bg-warning-surface px-4 py-3 text-sm text-warning-text">
      <PauseCircle className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">
        <p className="font-semibold">{t("On hold. It cannot be completed until released.")}</p>
        <p className="whitespace-pre-wrap break-words">{hold.reason}</p>
        <p className="text-xs">{[hold.held_by, formatDateTime(hold.held_at)].filter(Boolean).join(" · ")}</p>
      </div>
    </div>
  )
}

/** Hold or release one transfer. Both need a note, which is kept and audited. */
export function HoldButton({ transactionId, held }: { transactionId: string; held: boolean }) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState("")
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const close = () => { setOpen(false); setNote(""); setError("") }

  const submit = async () => {
    setBusy(true); setError("")
    const r = await api(`/api/admin/transactions/${encodeURIComponent(transactionId)}/hold`, jsonBody("POST", { release: held, note: note.trim() }))
    setBusy(false)
    holdsChanged()
    if (!r.ok) return setError(r.error)
    close()
  }

  return (
    <>
      <Button type="button" variant="outline" onClick={() => setOpen(true)}>{held ? t("Release hold") : t("Put on hold")}</Button>
      <Dialog open={open} onOpenChange={(o) => { if (!o) close() }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{held ? t("Release this transfer") : t("Put this transfer on hold")}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {held ? t("The transfer can be completed again. Its status does not change by itself.") : t("It cannot be completed until released. Payments are still recorded. The customer is not told.")}
            </p>
            <div className="space-y-1.5">
              <label htmlFor="hold-note" className="block text-sm font-medium">{t("Note")}</label>
              <Textarea id="hold-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={1000} rows={3} placeholder={t("Required, kept in the audit log")} />
              {error ? <p className="text-sm text-destructive-text" role="alert">{error}</p> : null}
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={close} disabled={busy}>{t("Cancel")}</Button>
            <Button disabled={busy || note.trim().length < 3} onClick={() => void submit()}>{held ? t("Release hold") : t("Put on hold")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** Earlier holds of one transfer, so a release note is not lost. */
export function HoldHistory({ holds }: { holds: TransferHold[] }) {
  const past = holds.filter((h) => h.released_at)
  if (!past.length) return null
  return (
    <section className="space-y-2">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{t("Earlier holds")}</h3>
      <ul className="divide-y">
        {past.map((h) => (
          <li key={h.held_at} className="py-2.5 text-sm">
            <p className="break-words">{h.reason}</p>
            <p className="text-xs text-muted-foreground">{[h.held_by, formatDateTime(h.held_at)].filter(Boolean).join(" · ")}</p>
            <p className="mt-1 break-words">{t("Released: {note}", { note: h.release_note ?? "" })}</p>
            <p className="text-xs text-muted-foreground">{[h.released_by, formatDateTime(h.released_at!)].filter(Boolean).join(" · ")}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
