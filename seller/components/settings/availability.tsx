"use client"
import * as React from "react"
import Link from "next/link"
import { ArrowLeft, Clock } from "@ciuna/ui-web"
import { Banner, Button, Card, EmptyState, Field,  Select, Skeleton } from "@ciuna/ui-web"
import { RequirePermission } from "@/components/no-access"
import { api } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useT } from "@/lib/i18n"
import { ExpertOnly, useExpertError, useServices } from "@/components/expert/shared"
import { AvailabilityEditor, type ScheduleData } from "@/components/expert/availability-editor"
import { TimeOffPanel } from "@/components/expert/time-off-panel"
import { UpcomingSlots } from "@/components/expert/upcoming-slots"
import { SectionHeader } from "@/components/settings/section-header"

export function AvailabilitySection() {
  return <RequirePermission permission="availability"><AvailabilityPageContent /></RequirePermission>
}

function AvailabilityPageContent() {
  return <ExpertOnly><Availability /></ExpertOnly>
}

function Availability() {
  const { t } = useT()
  const errText = useExpertError()
  const { data, error, loading, reload } = useServices()
  const [picked, setPicked] = React.useState<string | null>(null)
  const [token, setToken] = React.useState(0)
  const services = data?.services ?? []
  const service = services.find((s) => s.id === picked) ?? services[0]
  const sched = useQuery<ScheduleData>(service ? `expert/schedule/${service.id}` : null, () => api(`/api/merchant/expert/services/${service!.id}/schedule`))
  const [saved, setSaved] = React.useState<ScheduleData | null>(null)
  React.useEffect(() => setSaved(null), [service?.id])
  const current = saved ?? sched.data
  const zone = current?.schedule?.timezone ?? service?.timezone ?? "UTC"

  return (
    <div>
      <SectionHeader back={<Link href="/settings" className="inline-flex h-12 items-center gap-1.5 text-sm font-semibold text-ink-2 hover:text-ink md:hidden"><ArrowLeft className="size-4" aria-hidden />{t("action.back")}</Link>} title={t("expert.avail.title")} />
      {loading ? <div className="space-y-3"><Skeleton className="h-12" /><Skeleton className="h-64" /></div>
        : error && !data ? <Banner tone="destructive" title={errText(error)} action={<Button size="sm" variant="secondary" onClick={() => void reload()}>{t("action.retry")}</Button>} />
        : !service ? <Card><EmptyState icon={<Clock />} title={t("expert.avail.noservice.title")} description={t("expert.avail.noservice.body")} action={<Button asChild><Link href="/services/new">{t("expert.services.add")}</Link></Button>} /></Card>
        : (
          <div className="space-y-4">
            {services.length > 1 ? (
              <Field label={t("expert.avail.service")}>
                <Select value={service.id} onChange={(e) => setPicked(e.target.value)}>{services.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}</Select>
              </Field>
            ) : null}
            {sched.error && !sched.data ? <Banner tone="destructive" title={errText(sched.error)} action={<Button size="sm" variant="secondary" onClick={() => void sched.reload()}>{t("action.retry")}</Button>} />
              : sched.loading ? <Skeleton className="h-64" />
              : (
                <>
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)] lg:items-start">
                    <AvailabilityEditor key={service.id} service={service} data={current} onSaved={(d) => { setSaved(d); setToken((n) => n + 1); void reload() }} />
                    <div className="space-y-6 lg:sticky lg:top-6">
                      <TimeOffPanel services={services} zone={zone} defaultServiceId={service.id} onDone={() => setToken((n) => n + 1)} />
                      <UpcomingSlots serviceId={service.id} zone={zone} refreshToken={token} />
                    </div>
                  </div>
                </>
              )}
          </div>
        )}
    </div>
  )
}
