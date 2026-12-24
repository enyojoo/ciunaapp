"use client"
import * as React from "react"
import { Landmark, Lock, Plus, Trash2, Wallet } from "@ciuna/ui-web"
import { Banner, Button, ConfirmDialog, EmptyState, SidePanel, Skeleton, StatusBadge, cn, useToast } from "@ciuna/ui-web"
import { SellerNoAccess } from "@/components/no-access"
import { api, ApiError } from "@/lib/api"
import { invalidate, useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { BackLink, Group, ListRow, Note } from "@/components/money/ui"
import { methodName } from "@/components/earnings/data"
import { AddMethodSheet } from "@/components/earnings/add-method-sheet"
import type { PayoutMethod } from "@/components/earnings/logic"
import { PayoutCodeSheet } from "@/components/earnings/payout-code-sheet"
import { SectionHeader } from "@/components/settings/section-header"
import { useRecordSheet } from "@/hooks/use-record-sheet"
import { useMedia } from "@/hooks/use-media"
import { RecordLink, TableRow, TableShell, td, th } from "@/components/record-table"

export function PayoutMethodsSection() {
  const { merchant, can } = useSeller()
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const list = useQuery<{ methods: PayoutMethod[]; holderName?: string | null; codeRequired?: boolean; codeSentTo?: string | null }>(can("payouts") ? "payout-methods" : null, () => api("/api/merchant/payout-methods"))
  const [adding, setAdding] = React.useState(false)
  const [removing, setRemoving] = React.useState<string | null>(null)
  const [busy, setBusy] = React.useState(false)
  // The change waiting for the emailed code.
  const [pending, setPending] = React.useState<((code: string) => Promise<void>) | null>(null)
  // Rows under 768, a table from 768. A method opens in the right-hand sheet.
  const wide = useMedia("(min-width: 768px)")
  const sheet = useRecordSheet()
  if (!merchant) return null
  if (!can("payouts")) return (
    <SellerNoAccess pageTitle={t("earnings.methods.title")} titleKey="earnings.payouts.noAccess.title" bodyKey="earnings.payouts.noAccess.body" />
  )

  const codeRequired = list.data?.codeRequired === true
  async function change(method: "PATCH" | "DELETE", id: string, done: string, code?: string) {
    await api(`/api/merchant/payout-methods/${id}`, { method, json: { code } })
    invalidate("payout-methods"); await list.reload(); toast.show(t(done))
  }
  async function makeDefault(id: string) {
    const run = (code?: string) => change("PATCH", id, "earnings.methods.defaultSet", code)
    if (codeRequired) { sheet.close(); setPending(() => run); return }
    try { await run() } catch (e) { toast.show(errText(e instanceof ApiError ? e.code : undefined), "error") }
  }
  async function remove() {
    if (!removing) return
    const id = removing
    const run = (code?: string) => change("DELETE", id, "earnings.methods.removed", code)
    if (codeRequired) { setRemoving(null); setPending(() => run); return }
    setBusy(true)
    try { await run() } catch (e) { toast.show(errText(e instanceof ApiError ? e.code : undefined), "error") } finally { setBusy(false); setRemoving(null) }
  }

  const methods = list.data?.methods ?? []
  const open = methods.find((m) => m.id === sheet.id) ?? null
  const nameOf = (m: PayoutMethod) => methodName(m, t(`earnings.kind.${m.kind}`))
  const stateOf = (m: PayoutMethod) => !m.verified
    ? <StatusBadge status="pending" label={t("earnings.methods.inReview")} />
    : <StatusBadge status={m.is_default ? "live" : "neutral"} label={t(m.is_default ? "earnings.methods.defaultBadge" : "earnings.methods.verified")} />
  return (
    <>
      <SectionHeader back={<BackLink href="/earnings" label={t("action.back")} />} title={t("earnings.methods.title")} action={<Button size="sm" onClick={() => setAdding(true)}><Plus aria-hidden />{t("earnings.methods.addShort")}</Button>} />
      <div className="space-y-3.5">
        {list.error && !list.data ? <Banner tone="destructive" title={errText(list.error.code)} action={<Button variant="secondary" size="sm" onClick={() => list.reload()}>{t("action.retry")}</Button>} /> : null}
        {list.loading && !list.data ? <Skeleton className="h-16 rounded-[14px]" /> : null}
        {list.data && !methods.length ? (
          <div className="rounded-[20px] bg-white"><EmptyState icon={<Landmark />} title={t("earnings.methods.empty.title")} description={t("earnings.methods.empty.body")} action={<Button onClick={() => setAdding(true)}>{t("earnings.methods.add")}</Button>} /></div>
        ) : null}
        {!methods.length ? null : !wide ? (
          <Group>
            {methods.map((m) => <ListRow key={m.id} icon={<Wallet />} title={nameOf(m)} meta={`${t(`earnings.kind.${m.kind}`)} · ${m.currency}`} badge={stateOf(m)} onClick={() => sheet.open(m.id)} />)}
          </Group>
        ) : (
          <TableShell label={t("earnings.methods.title")}>
            <thead>
              <tr>
                <th scope="col" className={th}>{t("earnings.payout.method")}</th>
                <th scope="col" className={th}>{t("earnings.methods.col.type")}</th>
                <th scope="col" className={th}>{t("catalog.field.currency")}</th>
                <th scope="col" className={th}>{t("earnings.payout.statusCol")}</th>
              </tr>
            </thead>
            <tbody>
              {methods.map((m) => (
                <TableRow key={m.id} onOpen={() => sheet.open(m.id)}>
                  <td className={cn(td, "w-full")}><RecordLink href={`/settings?tab=business&section=payouts&open=${m.id}`} onOpen={() => sheet.open(m.id)}>{nameOf(m)}</RecordLink></td>
                  <td className={cn(td, "whitespace-nowrap text-ink-2")}>{t(`earnings.kind.${m.kind}`)}</td>
                  <td className={cn(td, "whitespace-nowrap")}>{m.currency}</td>
                  <td className={cn(td, "whitespace-nowrap")}>{stateOf(m)}</td>
                </TableRow>
              ))}
            </tbody>
          </TableShell>
        )}
        <Note icon={<Lock aria-hidden />}>{t("earnings.methods.verify.title")}</Note>
        {codeRequired && list.data?.codeSentTo ? <Note icon={<Lock aria-hidden />}>{t("payoutCode.note", { email: list.data.codeSentTo })}</Note> : null}
      </div>
      <SidePanel open={Boolean(open)} onOpenChange={(o) => { if (!o) sheet.close() }} title={open ? nameOf(open) : t("earnings.methods.title")}
        footer={open ? (
          <>
            <Button variant="danger-quiet" onClick={() => { const id = open.id; sheet.close(); setRemoving(id) }}><Trash2 aria-hidden />{t("action.remove")}</Button>
            {!open.is_default && open.verified ? <Button onClick={() => void makeDefault(open.id)}>{t("earnings.methods.makeDefault")}</Button> : null}
          </>
        ) : undefined}>
        {open ? (
          <Group className="rounded-[20px] border border-hairline">
            <ListRow title={t("earnings.methods.col.type")} value={t(`earnings.kind.${open.kind}`)} />
            <ListRow title={t("catalog.field.currency")} value={open.currency} />
            <ListRow title={t("earnings.payout.statusCol")} badge={stateOf(open)} />
          </Group>
        ) : null}
      </SidePanel>
      <AddMethodSheet open={adding} onOpenChange={setAdding} defaultCurrency={merchant.default_currency} holderName={list.data?.holderName} codeRequired={codeRequired} onAdded={() => { invalidate("payout-methods"); void list.reload() }} />
      <PayoutCodeSheet open={Boolean(pending)} onOpenChange={(o) => !o && setPending(null)} onConfirm={async (code) => { await pending?.(code) }} />
      <ConfirmDialog open={Boolean(removing)} onOpenChange={(o) => !o && setRemoving(null)} title={t("earnings.methods.remove.q")} description={t("earnings.methods.remove.body")} confirmLabel={t("action.remove")} cancelLabel={t("action.cancel")} destructive busy={busy} onConfirm={remove} />
    </>
  )
}
