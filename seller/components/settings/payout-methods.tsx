"use client"
import * as React from "react"
import { Landmark, Lock, Plus, Trash2, Wallet } from "@ciuna/ui-web"
import { Banner, Button, ConfirmDialog, EmptyState,  Skeleton, useToast } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { api, ApiError } from "@/lib/api"
import { invalidate, useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { BackLink, Note, PayRow } from "@/components/money/ui"
import { methodName } from "@/components/earnings/data"
import { AddMethodSheet } from "@/components/earnings/add-method-sheet"
import type { PayoutMethod } from "@/components/earnings/logic"
import { SectionHeader } from "@/components/settings/section-header"

export function PayoutMethodsSection() {
  const { merchant, can } = useSeller()
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const list = useQuery<{ methods: PayoutMethod[] }>(can("payouts") ? "payout-methods" : null, () => api("/api/merchant/payout-methods"))
  const [adding, setAdding] = React.useState(false)
  const [removing, setRemoving] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  if (!merchant) return null
  if (!can("payouts")) return (
    <SellerNoAccess pageTitle={t("earnings.methods.title")} titleKey="earnings.payouts.noAccess.title" bodyKey="earnings.payouts.noAccess.body" />
  )

  async function makeDefault(id: string) {
    try { await api(`/api/merchant/payout-methods/${id}`, { method: "PATCH" }); invalidate("payout-methods"); await list.reload(); toast.show(t("earnings.methods.defaultSet")) } catch (e) { toast.show(errText(e instanceof ApiError ? e.code : undefined), "error") }
  }
  async function remove() {
    if (!removing) return
    setBusy(true)
    try { await api(`/api/merchant/payout-methods/${removing}`, { method: "DELETE" }); invalidate("payout-methods"); await list.reload(); toast.show(t("earnings.methods.removed")) } catch (e) { toast.show(errText(e instanceof ApiError ? e.code : undefined), "error") } finally { setBusy(false); setRemoving(null) }
  }

  const methods = list.data?.methods ?? []
  return (
    <>
      <SectionHeader back={<BackLink href="/earnings" label={t("action.back")} />} title={t("earnings.methods.title")} action={<Button size="sm" onClick={() => setAdding(true)}><Plus aria-hidden />{t("earnings.methods.addShort")}</Button>} />
      <div className="space-y-3.5">
        {list.error && !list.data ? <Banner tone="destructive" title={errText(list.error.code)} action={<Button variant="secondary" size="sm" onClick={() => list.reload()}>{t("action.retry")}</Button>} /> : null}
        {list.loading && !list.data ? <Skeleton className="h-16 rounded-[14px]" /> : null}
        {list.data && !methods.length ? (
          <div className="rounded-[20px] bg-white"><EmptyState icon={<Landmark />} title={t("earnings.methods.empty.title")} description={t("earnings.methods.empty.body")} action={<Button onClick={() => setAdding(true)}>{t("earnings.methods.add")}</Button>} /></div>
        ) : null}
        <div role="radiogroup" aria-label={t("earnings.methods.title")} className="space-y-2.5">
          {methods.map((m) => (
            <PayRow
              key={m.id}
              icon={<Wallet />}
              title={methodName(m, t(`earnings.kind.${m.kind}`))}
              meta={m.verified ? `${m.is_default ? `${t("earnings.methods.defaultBadge")} · ` : ""}${t(`earnings.kind.${m.kind}`)} · ${m.currency}` : t("earnings.methods.inReview")}
              selected={m.is_default}
              onClick={!m.is_default && m.verified ? () => makeDefault(m.id) : undefined}
              trail={<button type="button" aria-label={t("action.remove")} onClick={() => setRemoving(m.id)} className="flex size-10 items-center justify-center rounded-full text-destructive-text outline-none hover:bg-destructive-surface focus-visible:ring-2 focus-visible:ring-ring"><Trash2 className="size-4" aria-hidden /></button>}
            />
          ))}
        </div>
        <Note icon={<Lock aria-hidden />}>{t("earnings.methods.verify.title")}</Note>
      </div>
      <AddMethodSheet open={adding} onOpenChange={setAdding} defaultCurrency={merchant.default_currency} onAdded={() => { invalidate("payout-methods"); void list.reload() }} />
      <ConfirmDialog open={Boolean(removing)} onOpenChange={(o) => !o && setRemoving(null)} title={t("earnings.methods.remove.q")} description={t("earnings.methods.remove.body")} confirmLabel={t("action.remove")} cancelLabel={t("action.cancel")} destructive busy={busy} onConfirm={remove} />
    </>
  )
}
