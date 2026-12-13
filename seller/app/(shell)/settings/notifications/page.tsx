"use client"
import * as React from "react"
import { Mail } from "@ciuna/ui-web"
import { Card, CardBody, CardHeader, PageHeader, Skeleton, Switch, useToast } from "@ciuna/ui-web"
import { api, ApiError } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"

interface State { prefs: { email: boolean; muted_kinds: string[] }; kinds: string[] }

export default function NotificationsPage() {
  const { merchant } = useSeller()
  const { t } = useT()
  const errText = useErrorText()
  const toast = useToast()
  const q = useQuery<State>("notifications", () => api("/api/merchant/notifications"))
  if (!merchant) return null
  const s = q.data

  async function save(patch: Partial<State["prefs"]>) {
    if (!s) return
    const next = { ...s.prefs, ...patch }
    q.setData({ ...s, prefs: next })
    try { await api("/api/merchant/notifications", { method: "PUT", json: next }) } catch (e) { q.setData(s); toast.show(errText(e instanceof ApiError ? e.code : undefined), "error") }
  }
  const muted = (k: string) => s?.prefs.muted_kinds.includes(k)
  const toggleKind = (k: string, on: boolean) => save({ muted_kinds: on ? s!.prefs.muted_kinds.filter((x) => x !== k) : [...s!.prefs.muted_kinds, k] })

  return (
    <>
      <PageHeader title={t("notif.title")} description={t("notif.subtitle")} />
      {q.loading && !s ? <Skeleton className="h-48" /> : s ? (
        <div className="space-y-4">
          <Card>
            <CardHeader title={t("notif.channels")} />
            <div className="divide-y divide-hairline">
              <div className="flex items-center gap-3 p-4">
                <Mail className="size-5 text-muted" aria-hidden />
                <div className="min-w-0 flex-1"><p className="font-semibold">{t("notif.email")}</p><p className="text-sm text-muted">{t("notif.email.body")}</p></div>
                <Switch checked={s.prefs.email} onCheckedChange={(v) => save({ email: v })} label={t("notif.email")} />
              </div>
            </div>
          </Card>
          <Card>
            <CardHeader title={t("notif.kinds")} description={t("notif.kinds.body")} />
            <div className="divide-y divide-hairline">
              {s.kinds.filter((k) => (merchant.type === "store" ? k !== "booking_new" : k !== "order_new" && k !== "delivery_unarranged")).map((k) => (
                <div key={k} className="flex items-center gap-3 p-4">
                  <span className="flex-1 font-semibold">{t(`notif.kind.${k}`)}</span>
                  <Switch checked={!muted(k)} onCheckedChange={(v) => toggleKind(k, v)} label={t(`notif.kind.${k}`)} />
                </div>
              ))}
            </div>
          </Card>
        </div>
      ) : null}
    </>
  )
}
