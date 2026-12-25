"use client"
import * as React from "react"
import Link from "next/link"
import { Briefcase, Plus } from "@ciuna/ui-web"
import { Amount, Banner, Button, Card, ConfirmDialog, EmptyState, PageHeader, SidePanel, Skeleton, StatusBadge, Switch, cn, useToast } from "@ciuna/ui-web"
import { RequirePermission } from "@/components/no-access"
import { api } from "@/lib/api"
import { invalidate } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useT } from "@/lib/i18n"
import { Chip, ExpertOnly, FULFILLMENT_KEYS, useExpertError, useServices, type ExpertService } from "@/components/expert/shared"
import { formatDuration } from "@/components/expert/logic"
import { Thumb } from "@/components/catalog/ui"
import { ServiceForm } from "@/components/expert/service-form"
import { useRecordSheet } from "@/hooks/use-record-sheet"
import { useMedia } from "@/hooks/use-media"
import { FullPageLink, RecordLink, TableRow, TableShell, td, th } from "@/components/record-table"

export default function ServicesPage() {
  return <RequirePermission permission="catalog"><ServicesPageContent /></RequirePermission>
}

function ServicesPageContent() {
  return <ExpertOnly><React.Suspense fallback={null}><Services /></React.Suspense></ExpertOnly>
}

function Services() {
  const { t } = useT()
  const toast = useToast()
  const errText = useExpertError()
  const { merchant, can } = useSeller()
  const { data, error, loading, reload } = useServices()
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [confirm, setConfirm] = React.useState<ExpertService | null>(null)
  const [message, setMessage] = React.useState<string | null>(null)
  const canEdit = can("catalog")
  const live = merchant?.status === "live"
  // Rows under 768, a table from 768. A service opens (and a new one is written) in the right-hand sheet.
  const wide = useMedia("(min-width: 768px)")
  const sheet = useRecordSheet()
  const [dirty, setDirty] = React.useState(false)
  const [discard, setDiscard] = React.useState(false)

  async function publish(s: ExpertService) {
    setMessage(null)
    if (!s.meeting_instructions?.trim()) {
      toast.show(t("expert.services.needs_instructions"), "error")
      sheet.open(s.id)
      return
    }
    setBusyId(s.id)
    try {
      await api(`/api/merchant/expert/services/${s.id}`, { method: "PATCH", json: { is_published: true } })
      invalidate("expert/")
      await reload()
      toast.show(t("expert.form.toast.published"))
    } catch (e) {
      setMessage(errText(e))
    } finally {
      setBusyId(null)
    }
  }

  async function unpublish(s: ExpertService) {
    setBusyId(s.id)
    try {
      await api(`/api/merchant/expert/services/${s.id}`, { method: "DELETE" })
      invalidate("expert/")
      await reload()
      toast.show(t("expert.form.toast.unpublished"))
    } catch (e) {
      setMessage(errText(e))
    } finally {
      setBusyId(null)
      setConfirm(null)
    }
  }

  const units = { h: t("expert.unit.h"), min: t("expert.unit.min") }

  const priceOf = (s: ExpertService) => {
    const price = s.pricing_type === "fixed" ? { v: s.fixed_amount, c: s.fixed_currency } : { v: s.hourly_rate, c: s.hourly_currency }
    return s.pricing_type === "quote" ? t("expert.pricing.quote") : <><Amount value={price.v} currency={price.c} className="!text-[13px]" />{s.pricing_type === "hourly" ? ` ${t("expert.services.per_hour")}` : ""}</>
  }
  const durationOf = (s: ExpertService) => (s.default_duration_minutes ? formatDuration(s.default_duration_minutes, units) : "")
  const slotsOf = (s: ExpertService) => {
    const open = s.upcoming_slots ?? 0
    return open === 0
      ? <span className="inline-flex flex-wrap items-center gap-2"><Chip tone="warning">{t("expert.services.slots.none")}</Chip><Link href="/availability" className="font-semibold text-primary-text underline-offset-4 hover:underline">{t("expert.services.slots.set")}</Link></span>
      : t("expert.services.slots", { count: open })
  }
  const toggleOf = (s: ExpertService) => canEdit ? (
    <Switch checked={s.is_published} label={t("expert.services.publish_toggle", { title: s.title })} disabled={busyId === s.id || (!s.is_published && (!live || s.pricing_type === "quote"))} onCheckedChange={(v) => (v ? publish(s) : setConfirm(s))} />
  ) : null
  // Review state wins over the publish state, as in the catalog.
  const badgeOf = (s: ExpertService) => s.review_status === "rejected" ? <span title={s.review_note ?? undefined}><StatusBadge status="rejected" label={t("status.rejected")} /></span>
    : s.review_status === "pending" ? <StatusBadge status="in review" label={t("status.in_review")} />
    : <StatusBadge status={s.is_published ? "live" : "draft"} label={s.is_published ? t("status.live") : t("status.draft")} />
  const services = data?.services ?? []
  const isNew = sheet.id === "new"
  const editing = services.find((s) => s.id === sheet.id) ?? null
  const sheetOpen = canEdit ? isNew || Boolean(editing) : Boolean(editing)
  const closeSheet = () => { setDirty(false); sheet.close() }

  return (
    <div>
      {/* Phone: large title and Add. From 768px the title row holds the action (no top bar). */}
      <div className="md:hidden">
        <PageHeader title={t("expert.services.title")} action={canEdit ? <Button size="sm" onClick={() => sheet.open("new")}><Plus />{t("expert.services.addShort")}</Button> : undefined} />
      </div>
      <div className="mb-5 hidden items-center gap-3 md:flex md:pr-14">
        <h1 className="flex-none text-2xl font-bold tracking-tight text-ink">{t("expert.services.title")}</h1>
        {canEdit ? <div className="ml-auto"><Button onClick={() => sheet.open("new")}><Plus />{t("expert.services.add")}</Button></div> : null}
      </div>
      <div className="space-y-4">
        {message ? <Banner tone="destructive" title={message} /> : null}
        {!live && data?.services.length ? <Banner tone="warning" title={t("expert.form.notlive.title")}>{t("errors.MERCHANT_NOT_LIVE")}</Banner> : null}
        {loading ? (
          <div className="space-y-3"><Skeleton className="h-16" /><Skeleton className="h-16" /></div>
        ) : error && !data ? (
          <Banner tone="destructive" title={errText(error)} action={<Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>} />
        ) : !services.length ? (
          <Card className="rounded-[20px]"><EmptyState icon={<Briefcase />} title={t("expert.services.empty.title")} description={t("expert.services.empty.body")} action={canEdit ? <Button onClick={() => sheet.open("new")}>{t("expert.services.add")}</Button> : undefined} /></Card>
        ) : (
          !wide ? (
            <ul className="overflow-hidden rounded-[20px] bg-white">
              {services.map((s) => (
                <li key={s.id} className="relative flex min-h-14 items-center gap-3 px-4 py-2.5 [&+&]:before:absolute [&+&]:before:inset-x-4 [&+&]:before:top-0 [&+&]:before:h-px [&+&]:before:bg-hairline">
                  <Link href={`/services/${s.id}`} scroll={false} onClick={(e) => { e.preventDefault(); sheet.open(s.id) }} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    <Thumb src={s.image_url} icon={Briefcase} className="size-12" />
                    <span className="block min-w-0">
                    <span className="block min-w-0 break-words text-base font-semibold leading-[22px] text-ink">{s.title}</span>
                    <span className="block text-[13px] font-medium leading-[18px] text-ink-2">{priceOf(s)}{durationOf(s) ? ` · ${durationOf(s)}` : ""} · {t(FULFILLMENT_KEYS[s.fulfillment_type])}</span>
                    <span className="block text-[13px] font-medium leading-[18px] text-ink-2">{(s.upcoming_slots ?? 0) === 0 ? t("expert.services.slots.none") : t("expert.services.slots", { count: s.upcoming_slots ?? 0 })}</span>
                      <span className="mt-1 block">{badgeOf(s)}</span>
                    </span>
                  </Link>
                  {toggleOf(s)}
                </li>
              ))}
            </ul>
          ) : (
            <TableShell label={t("expert.services.title")}>
              <thead>
                <tr>
                  <th scope="col" className={th}>{t("expert.services.col.service")}</th>
                  <th scope="col" className={cn(th, "hidden lg:table-cell")}>{t("expert.services.col.format")}</th>
                  <th scope="col" className={cn(th, "text-right")}>{t("expert.services.col.price")}</th>
                  <th scope="col" className={cn(th, "hidden xl:table-cell")}>{t("expert.services.col.duration")}</th>
                  <th scope="col" className={cn(th, "hidden lg:table-cell")}>{t("expert.services.col.slots")}</th>
                  {canEdit ? <th scope="col" className={th}>{t("expert.services.col.published")}</th> : null}
                  <th scope="col" className={th}>{t("expert.services.col.status")}</th>
                </tr>
              </thead>
              <tbody>
                {services.map((s) => (
                  <TableRow key={s.id} onOpen={() => sheet.open(s.id)}>
                    <td className={cn(td, "w-full min-w-40")}><div className="flex items-center gap-3"><Thumb src={s.image_url} icon={Briefcase} className="size-12" /><RecordLink href={`/services/${s.id}`} onOpen={() => sheet.open(s.id)}>{s.title}</RecordLink></div></td>
                    <td className={cn(td, "hidden whitespace-nowrap text-ink-2 lg:table-cell")}>{t(FULFILLMENT_KEYS[s.fulfillment_type])}</td>
                    <td className={cn(td, "whitespace-nowrap text-right tabular-nums")}>{priceOf(s)}</td>
                    <td className={cn(td, "hidden whitespace-nowrap text-ink-2 xl:table-cell")}>{durationOf(s)}</td>
                    <td className={cn(td, "hidden min-w-44 text-ink-2 lg:table-cell")}>{slotsOf(s)}</td>
                    {canEdit ? <td className={td}>{toggleOf(s)}</td> : null}
                    <td className={td}>{badgeOf(s)}</td>
                  </TableRow>
                ))}
              </tbody>
            </TableShell>
          )
        )}
      </div>
      <SidePanel open={sheetOpen} onOpenChange={(o) => { if (!o) (dirty ? setDiscard(true) : closeSheet()) }} title={isNew ? t("expert.form.new") : t("expert.form.edit")} className="sm:max-w-[620px]"
        headerAction={editing ? <FullPageLink href={`/services/${editing.id}`}>{t("expert.services.full")}</FullPageLink> : undefined}>
        {sheetOpen ? <ServiceForm key={sheet.id} service={editing} embedded onDirtyChange={setDirty} onSaved={() => { void reload(); closeSheet() }} /> : null}
      </SidePanel>
      <ConfirmDialog open={discard} onOpenChange={setDiscard} title={t("catalog.discard.title")} description={t("expert.form.discard.body")} confirmLabel={t("catalog.discard.confirm")} cancelLabel={t("catalog.discard.keep")} destructive onConfirm={() => { setDiscard(false); closeSheet() }} />
      <ConfirmDialog open={Boolean(confirm)} onOpenChange={(o) => !o && setConfirm(null)} title={t("expert.form.unpublish.confirm")} description={t("expert.form.unpublish.confirm.body")} confirmLabel={t("expert.form.unpublish.action")} cancelLabel={t("action.cancel")} destructive busy={Boolean(confirm && busyId === confirm.id)} onConfirm={() => confirm && unpublish(confirm)} />
    </div>
  )
}
