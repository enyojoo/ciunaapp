"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Info } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Switch } from "@/components/ui/switch"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { usePermissions } from "@/lib/permissions"
import { Sheet, useLastValue } from "@/components/ui/sheet"
import { DecisionDialog } from "@/components/merchants/decision-dialog"
import { DetailRow, ErrorBanner, FinanceStatusBadge, NoticeBanner, VerifiedBadge } from "./finance-ui"
import { FINANCE_ERROR_TEXT, fapi, formatDateTime, formatMoney, isHeld, jsonBody, kindLabel, type PayoutRow } from "./finance-lib"
import { t } from "@/lib/i18n"

const REJECT_CHIPS = ["Payout details could not be verified.", "Name on the account doesn't match the business."]

interface Reveal { payout: PayoutRow & { method_id?: string }; verified: boolean; kind?: string; details: Record<string, string> | null }

export const payoutNet = (p: PayoutRow) => {
  const n = Number(p.amount) - Number(p.fee)
  return Number.isFinite(n) ? Math.max(0, Math.round(n * 100) / 100) : Number(p.net)
}

/** Reads the joined method verification from a list row; undefined when the API did not send it. */
export function rowVerified(r: PayoutRow): boolean | undefined {
  const j = r.merchant_payout_methods
  const m = Array.isArray(j) ? j[0] : j
  return m && typeof m.verified === "boolean" ? m.verified : undefined
}

function ReferenceDialog({ open, onOpenChange, busy, error, onConfirm }: {
  open: boolean; onOpenChange: (o: boolean) => void; busy: boolean; error: string | null; onConfirm: (ref: string) => void
}) {
  const [ref, setRef] = useState("")
  useEffect(() => { if (open) setRef("") }, [open])
  const valid = ref.trim().length >= 3
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("Mark as paid")}</DialogTitle>
          <DialogDescription>{t("Enter the bank or SBP transfer reference. Only confirm after the money has left Ciuna's account.")}</DialogDescription>
        </DialogHeader>
        <div className="space-y-1.5">
          <Label htmlFor="payout-ref">{t("Bank or SBP reference")}</Label>
          <Input id="payout-ref" value={ref} maxLength={120} autoFocus onChange={(e) => setRef(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && valid && !busy) onConfirm(ref.trim()) }} />
        </div>
        <ErrorBanner message={error} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>{t("Cancel")}</Button>
          <Button className="bg-primary text-primary-foreground" disabled={!valid || busy} onClick={() => onConfirm(ref.trim())}>
            {busy ? t("Saving...") : t("Mark as paid")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Payout record sheet: amounts, audited reveal of the destination, method verification, decisions. */
export function PayoutPanel({ payout, role, holdsAvailable, onClose, onChanged }: {
  payout: PayoutRow | null; role?: string | null; /** The holds table exists. */ holdsAvailable?: boolean; onClose: () => void; onChanged: () => void
}) {
  const act = usePermissions().can("finance.manage")
  const [reveal, setReveal] = useState<Reveal | null>(null)
  const [revealing, setRevealing] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dialogError, setDialogError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [dialog, setDialog] = useState<"paid" | "reject" | "hold" | "release" | null>(null)

  useEffect(() => { setReveal(null); setError(null); setNotice(null); setDialog(null) }, [payout?.id])

  const p = useLastValue(payout)
  if (!p) return null
  const open = p.status === "requested" || p.status === "approved"

  const showDetails = async () => {
    setRevealing(true); setError(null)
    const res = await fapi<Reveal>(`/api/admin/payouts/${p.id}`)
    setRevealing(false)
    if (res.ok) setReveal(res.data); else setError(res.error)
  }

  const decide = async (body: Record<string, unknown>, success: string, closeAfter: boolean) => {
    setBusy(true); setDialogError(null); setError(null)
    const res = await fapi(`/api/admin/payouts/${p.id}`, jsonBody("POST", body))
    setBusy(false)
    if (!res.ok) { setDialogError(res.error); setError(res.error); return }
    setDialog(null); setNotice(success); onChanged()
    if (closeAfter) onClose()
  }

  const toggleVerified = async (verified: boolean) => {
    const methodId = reveal?.payout?.method_id
    if (!methodId) return
    setBusy(true); setError(null)
    const res = await fapi(`/api/admin/payout-methods/${methodId}/verify`, jsonBody("POST", { verified }))
    setBusy(false)
    if (!res.ok) { setError(res.error); return }
    setReveal({ ...reveal!, verified }); setNotice(verified ? t("Payout method marked verified.") : t("Payout method marked unverified."))
  }

  const snap = p.method_snapshot || {}
  const held = isHeld(p)

  const setHold = async (action: "hold" | "release", note: string) => {
    setBusy(true); setDialogError(null); setError(null)
    const res = await fapi(`/api/admin/payouts/${p.id}/hold`, jsonBody("POST", { action, note }))
    setBusy(false)
    if (!res.ok) { setDialogError(res.error); return }
    setDialog(null); onChanged(); onClose()
  }

  return (
    <>
      <Sheet
        open={Boolean(payout)}
        onOpenChange={(o) => { if (!o) onClose() }}
        title={
          <span className="flex flex-wrap items-center justify-between gap-3">
            <span className="min-w-0 break-words"><span className="sr-only">{t("Payout:")} </span>{p.merchants?.display_name || t("Merchant")}</span>
            <FinanceStatusBadge status={held ? "on_hold" : p.status} />
          </span>
        }
        size="md"
        description={t("Requested {date}", { date: formatDateTime(p.requested_at) })}
        footer={act && open ? (
          <>
            <Button variant="secondary" size="lg" className="flex-1 bg-destructive-surface text-destructive-text hover:bg-destructive-surface/80" disabled={busy} onClick={() => { setDialogError(null); setDialog("reject") }}>{t("Reject")}</Button>
            {holdsAvailable && !held ? <Button variant="outline" size="lg" className="flex-1" disabled={busy} onClick={() => { setDialogError(null); setDialog("hold") }}>{t("Hold")}</Button> : null}
            {held ? <Button size="lg" className="flex-1" disabled={busy} onClick={() => { setDialogError(null); setDialog("release") }}>{t("Release hold")}</Button> : null}
            {!held && p.status === "requested" && (
              <Button variant="outline" size="lg" className="flex-1" disabled={busy} onClick={() => decide({ action: "approve" }, t("Payout approved."), true)}>{t("Approve")}</Button>
            )}
            {!held ? <Button size="lg" className="flex-1" disabled={busy} onClick={() => { setDialogError(null); setDialog("paid") }}>{t("Mark as paid")}</Button> : null}
          </>
        ) : null}
      >
        <div className="space-y-4">

          <NoticeBanner message={notice} />
          {p.hold && held ? (
            <div role="status" className="rounded-[14px] bg-warning-surface px-3 py-3 text-sm text-warning-text">
              <p className="font-semibold">{t("On hold: {reason}", { reason: p.hold.reason })}</p>
              <p className="text-xs">{[p.hold.held_by, formatDateTime(p.hold.held_at)].filter(Boolean).join(" · ")}</p>
            </div>
          ) : null}
          {!dialog && error === t(FINANCE_ERROR_TEXT.DISPUTE_HOLD!) ? (
            <p role="alert" className="flex items-start gap-2 rounded-[14px] bg-warning-surface px-3 py-3 text-sm font-medium text-warning-text">
              <Info className="mt-0.5 size-4 shrink-0" aria-hidden />{error}
            </p>
          ) : (
            <ErrorBanner message={dialog ? null : error} />
          )}

          <dl className="divide-y px-1">
            {([[t("Amount"), formatMoney(p.amount, p.currency)], [t("Payout fee"), formatMoney(p.fee, p.currency)], [t("Net payable"), formatMoney(payoutNet(p), p.currency)]] as const).map(([label, value]) => (
              <div key={label} className="flex flex-wrap items-center justify-between gap-2 py-3.5 text-[15px] font-semibold">
                <dt>{label}</dt>
                <dd className="tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          <dl className="divide-y">
            <DetailRow label={t("Merchant")}>
              <Link href={`/merchants/${p.merchant_id}`} className="text-primary-text hover:underline">{p.merchants?.display_name || t("Merchant")}</Link>
              {p.merchants?.country ? <span className="text-muted-foreground"> • {p.merchants.country}</span> : null}
              {" "}<Link href={`/finance/merchants/${p.merchant_id}`} className="text-xs text-primary-text hover:underline">{t("Money view")}</Link>
            </DetailRow>
            <DetailRow label={t("Method")}>{kindLabel(snap.kind)}{snap.label ? ` • ${snap.label}` : ""}{snap.last4 ? ` • ****${snap.last4}` : ""}</DetailRow>
            {p.decided_at && <DetailRow label={t("Decided")}>{formatDateTime(p.decided_at)}</DetailRow>}
            {p.paid_at && <DetailRow label={t("Paid")}>{formatDateTime(p.paid_at)}</DetailRow>}
            {p.reference && <DetailRow label={t("Reference")}>{p.reference}</DetailRow>}
            {p.reason && <DetailRow label={t("Reason")}>{p.reason}</DetailRow>}
            {p.hold?.released_at ? <DetailRow label={t("Hold released")}>{[p.hold.release_note, p.hold.released_by, formatDateTime(p.hold.released_at)].filter(Boolean).join(" · ")}<span className="block text-xs text-muted-foreground">{t("Held because: {reason}", { reason: p.hold.reason })}</span></DetailRow> : null}
          </dl>

          {act && (
            <div className="space-y-3 rounded-md border p-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium">{t("Payout destination")}</p>
                  <p className="text-xs text-muted-foreground">{t("Showing the full details is recorded in the audit log with your name.")}</p>
                </div>
                {!reveal && (
                  <Button variant="outline" className="h-10" onClick={showDetails} disabled={revealing}>
                    {revealing ? t("Loading...") : t("Show payout details")}
                  </Button>
                )}
              </div>
              {reveal && (
                <>
                  {reveal.details ? (
                    <dl className="divide-y rounded-md bg-neutral-surface px-3">
                      {Object.entries(reveal.details).map(([k, v]) => (
                        <DetailRow key={k} label={t(k.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase()))}>
                          <span className="select-all font-mono text-xs">{v}</span>
                        </DetailRow>
                      ))}
                    </dl>
                  ) : (
                    <p className="text-sm text-warning-text">{t("The destination details could not be read. Do not pay this out; ask the merchant to re-add the method.")}</p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-sm">{t("Method")} <VerifiedBadge verified={reveal.verified} /></div>
                    <label className="flex items-center gap-2 text-sm">
                      {t("Verified")}
                      <Switch checked={reveal.verified} disabled={busy || !reveal.payout?.method_id} onCheckedChange={toggleVerified} aria-label={t("Method verified")} />
                    </label>
                  </div>
                  {!reveal.verified && (
                    <p className="rounded-md bg-warning-surface px-3 py-2 text-xs text-warning-text">
                      {t("This method is not verified. Check that the account name matches the business before approving or paying.")}
                    </p>
                  )}
                </>
              )}
            </div>
          )}

          {!act && <p className="text-xs text-muted-foreground">{t("Your role can view payouts but not act on them.")}</p>}
        </div>
      </Sheet>

      <DecisionDialog
        open={dialog === "hold" || dialog === "release"}
        onOpenChange={(o) => { if (!o) setDialog(null) }}
        title={dialog === "release" ? t("Release the hold") : t("Hold this payout")}
        description={dialog === "release" ? t("Say what was checked. The note is kept in the audit log; the merchant does not see it.") : t("A held payout cannot be approved or paid until someone releases it. The merchant does not see this reason.")}
        confirmLabel={dialog === "release" ? t("Release hold") : t("Hold payout")}
        minLength={3}
        templates={false}
        busy={busy}
        error={dialogError}
        onConfirm={(note) => setHold(dialog === "release" ? "release" : "hold", note)}
      />

      <ReferenceDialog
        open={dialog === "paid"}
        onOpenChange={(o) => { if (!o) setDialog(null) }}
        busy={busy}
        error={dialogError}
        onConfirm={(reference) => decide({ action: "paid", reference }, t("Payout marked as paid."), true)}
      />
      <DecisionDialog
        open={dialog === "reject"}
        onOpenChange={(o) => { if (!o) setDialog(null) }}
        title={t("Reject payout")}
        description={t("The merchant sees this reason exactly as written. The held funds return to their available balance.")}
        confirmLabel={t("Reject payout")}
        destructive
        minLength={3}
        templates={REJECT_CHIPS}
        busy={busy}
        error={dialogError}
        onConfirm={(reason) => decide({ action: "reject", reason }, t("Payout rejected."), true)}
      />
    </>
  )
}
