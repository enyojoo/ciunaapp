"use client"
import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Briefcase, Plus } from "@ciuna/ui-web"
import { Amount, Banner, Button, Card, ConfirmDialog, EmptyState, PageHeader, Skeleton, StatusBadge, Switch, cn, useToast } from "@ciuna/ui-web"
import { RequirePermission } from "@/components/no-access"
import { api } from "@/lib/api"
import { invalidate } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useT } from "@/lib/i18n"
import { Chip, ExpertOnly, FULFILLMENT_KEYS, useExpertError, useServices, type ExpertService } from "@/components/expert/shared"
import { formatDuration } from "@/components/expert/logic"

export default function ServicesPage() {
  return <RequirePermission permission="catalog"><ServicesPageContent /></RequirePermission>
}

function ServicesPageContent() {
  return <ExpertOnly><Services /></ExpertOnly>
}

function Services() {
  const { t } = useT()
  const router = useRouter()
  const toast = useToast()
  const errText = useExpertError()
  const { merchant, can } = useSeller()
  const { data, error, loading, reload } = useServices()
  const [busyId, setBusyId] = React.useState<string | null>(null)
  const [confirm, setConfirm] = React.useState<ExpertService | null>(null)
  const [message, setMessage] = React.useState<string | null>(null)
  const canEdit = can("catalog")
  const live = merchant?.status === "live"

  async function publish(s: ExpertService) {
    setMessage(null)
    if (!s.meeting_instructions?.trim()) {
      toast.show(t("expert.services.needs_instructions"), "error")
      router.push(`/services/${s.id}`)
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
      ? <span className="inline-flex items-center gap-2"><Chip tone="warning">{t("expert.services.slots.none")}</Chip><Link href="/availability" className="font-semibold text-primary-text underline-offset-4 hover:underline">{t("expert.services.slots.set")}</Link></span>
      : t("expert.services.slots", { count: open })
  }
  const toggleOf = (s: ExpertService) => canEdit ? (
    <Switch checked={s.is_published} label={t("expert.services.publish_toggle", { title: s.title })} disabled={busyId === s.id || (!s.is_published && (!live || s.pricing_type === "quote"))} onCheckedChange={(v) => (v ? publish(s) : setConfirm(s))} />
  ) : null
  const badgeOf = (s: ExpertService) => <StatusBadge status={s.is_published ? "live" : "draft"} label={s.is_published ? t("status.live") : t("status.draft")} />
  const th = "border-b border-hairline bg-background px-3.5 py-2.5 text-left text-xs font-semibold uppercase tracking-[.04em] text-ink-2"
  const td = "border-b border-hairline px-3.5 py-[11px]"
  const services = data?.services ?? []

  return (
    <div>
      {/* Phone: large title and Add. From 768px the title row holds the action (no top bar). */}
      <div className="md:hidden">
        <PageHeader title={t("expert.services.title")} action={canEdit ? <Button asChild size="sm"><Link href="/services/new"><Plus />{t("expert.services.addShort")}</Link></Button> : undefined} />
      </div>
      <div className="mb-5 hidden items-center gap-3 md:flex md:pr-14">
        <h1 className="flex-none text-2xl font-bold tracking-tight text-ink">{t("expert.services.title")}</h1>
        {canEdit ? <div className="ml-auto"><Button asChild><Link href="/services/new"><Plus />{t("expert.services.add")}</Link></Button></div> : null}
      </div>
      <div className="space-y-4">
        {message ? <Banner tone="destructive" title={message} /> : null}
        {!live && data?.services.length ? <Banner tone="warning" title={t("expert.form.notlive.title")}>{t("errors.MERCHANT_NOT_LIVE")}</Banner> : null}
        {loading ? (
          <div className="space-y-3"><Skeleton className="h-16" /><Skeleton className="h-16" /></div>
        ) : error && !data ? (
          <Banner tone="destructive" title={errText(error)} action={<Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>} />
        ) : !services.length ? (
          <Card className="rounded-[20px]"><EmptyState icon={<Briefcase />} title={t("expert.services.empty.title")} description={t("expert.services.empty.body")} action={canEdit ? <Button asChild><Link href="/services/new">{t("expert.services.add")}</Link></Button> : undefined} /></Card>
        ) : (
          <>
            <ul className="overflow-hidden rounded-[20px] bg-white md:hidden">
              {services.map((s) => (
                <li key={s.id} className="relative flex min-h-14 items-center gap-3 px-4 py-2.5 [&+&]:before:absolute [&+&]:before:inset-x-4 [&+&]:before:top-0 [&+&]:before:h-px [&+&]:before:bg-hairline">
                  <Link href={`/services/${s.id}`} className="min-w-0 flex-1 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
                    <p className="truncate text-base font-semibold leading-[22px] text-ink">{s.title}</p>
                    <p className="text-[13px] font-medium leading-[18px] text-ink-2">{priceOf(s)}{durationOf(s) ? ` · ${durationOf(s)}` : ""}</p>
                    <p className="text-[13px] font-medium leading-[18px] text-ink-2">{(s.upcoming_slots ?? 0) === 0 ? t("expert.services.slots.none") : t("expert.services.slots", { count: s.upcoming_slots ?? 0 })}</p>
                  </Link>
                  {badgeOf(s)}
                  {toggleOf(s)}
                </li>
              ))}
            </ul>
            <div className="hidden overflow-hidden rounded-[20px] border border-hairline bg-white md:block">
              <table className="w-full border-collapse text-[13px] font-medium leading-[18px]">
                <thead>
                  <tr>
                    <th scope="col" className={th}>{t("expert.services.col.service")}</th>
                    <th scope="col" className={cn(th, "text-right")}>{t("expert.services.col.price")}</th>
                    <th scope="col" className={cn(th, "hidden lg:table-cell")}>{t("expert.services.col.duration")}</th>
                    <th scope="col" className={cn(th, "hidden lg:table-cell")}>{t("expert.services.col.slots")}</th>
                    {canEdit ? <th scope="col" className={th}>{t("expert.services.col.published")}</th> : null}
                    <th scope="col" className={th}>{t("expert.services.col.status")}</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((s) => (
                    <tr key={s.id} className="[&:last-child>td]:border-b-0">
                      <td className={td}><Link href={`/services/${s.id}`} className="rounded-lg text-ink outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50">{s.title}</Link></td>
                      <td className={cn(td, "whitespace-nowrap text-right tabular-nums")}>{priceOf(s)}</td>
                      <td className={cn(td, "hidden text-ink-2 lg:table-cell")}>{durationOf(s)}</td>
                      <td className={cn(td, "hidden text-ink-2 lg:table-cell")}>{slotsOf(s)}</td>
                      {canEdit ? <td className={td}>{toggleOf(s)}</td> : null}
                      <td className={td}>{badgeOf(s)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
      <ConfirmDialog open={Boolean(confirm)} onOpenChange={(o) => !o && setConfirm(null)} title={t("expert.form.unpublish.confirm")} description={t("expert.form.unpublish.confirm.body")} confirmLabel={t("expert.form.unpublish.action")} cancelLabel={t("action.cancel")} destructive busy={Boolean(confirm && busyId === confirm.id)} onConfirm={() => confirm && unpublish(confirm)} />
    </div>
  )
}
