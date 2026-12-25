"use client"

import { useEffect, useState } from "react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { api, jsonBody } from "@/components/merchants/merchant-lib"
import { usePermissions } from "@/lib/permissions"
import { t } from "@/lib/i18n"

/** Whether an account has two-step sign-in, and a super admin's way to remove it for someone who lost their device. */
export function AuthenticatorReset({ userId, name }: { userId: string; name: string }) {
  const { can } = usePermissions()
  const allowed = can("roles.manage")
  const [enabled, setEnabled] = useState<boolean | null>(null)
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (!allowed) return
    let live = true
    void api<{ enabled: boolean }>(`/api/admin/security/reset?user=${encodeURIComponent(userId)}`).then((r) => { if (live && r.ok) setEnabled(r.data.enabled === true) })
    return () => { live = false }
  }, [allowed, userId])
  if (!allowed || enabled === null) return null
  const reset = async () => {
    setBusy(true); setError(null)
    const r = await api("/api/admin/security/reset", jsonBody("POST", { userId, reason: reason.trim() }))
    setBusy(false)
    if (!r.ok) { setError(r.error); return }
    setEnabled(false); setOpen(false)
  }
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3 text-sm">
      <div>
        <p className="font-semibold">{t("Two-step sign-in")}</p>
        <p className="text-muted-foreground">{enabled ? t("On##two-step") : t("Off##two-step")}</p>
      </div>
      {enabled ? <Button variant="outline" className="h-10" onClick={() => { setReason(""); setError(null); setOpen(true) }}>{t("Remove authenticator")}</Button> : null}
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("Remove the authenticator of {name}?", { name })}</DialogTitle>
            <DialogDescription>{t("Do this only after checking who is asking. Until they set up a new one, a password alone signs in to this account.")}</DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="reset-reason">{t("How you checked it is them")}</Label>
            <Textarea id="reset-reason" rows={3} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
            <p className="text-xs text-muted-foreground">{t("Kept in the audit log.")}</p>
            {error ? <p role="alert" className="text-sm text-destructive-text">{error}</p> : null}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>{t("Cancel")}</Button>
            <Button variant="destructive" disabled={busy || reason.trim().length < 3} onClick={() => void reset()}>{t("Remove authenticator")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
