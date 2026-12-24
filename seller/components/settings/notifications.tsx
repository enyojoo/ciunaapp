"use client"
import * as React from "react"
import { Bell, Bolt, CalendarCheck, MessageSquare, Mail, Package, Store, Truck, Wallet } from "@ciuna/ui-web"
import {  Skeleton, Switch, useToast } from "@ciuna/ui-web"
import { BackLink, Group, ListRow } from "@/components/money/ui"
import { api, ApiError } from "@/lib/api"
import { useQuery } from "@/lib/query"
import { useSeller } from "@/lib/session"
import { useErrorText, useT } from "@/lib/i18n"
import { SectionHeader } from "@/components/settings/section-header"
import { OrderSoundGroup } from "@/components/settings/order-sound"

const ICON: Record<string, React.ReactNode> = { order_new: <Bolt />, delivery_unarranged: <Truck />, booking_new: <CalendarCheck />, message_new: <MessageSquare />, payout_update: <Wallet />, merchant_status: <Store />, listing_review: <Package /> }

interface State { prefs: { email: boolean; muted_kinds: string[] }; kinds: string[] }

export function NotificationsSection() {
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

  const store = merchant.type === "store"
  const kinds = (s?.kinds ?? []).filter((k) => (store ? k !== "booking_new" : k !== "order_new" && k !== "delivery_unarranged"))
  const orderKinds: string[] = kinds.filter((k) => k === "order_new" || k === "delivery_unarranged")
  const otherKinds = kinds.filter((k) => !orderKinds.includes(k))
  const row = (k: string) => (
    <ListRow key={k} icon={ICON[k] ?? <Bell />} title={t(`notif.kind.${k}`)} trail={<Switch checked={!muted(k)} onCheckedChange={(v) => toggleKind(k, v)} label={t(`notif.kind.${k}`)} />} />
  )

  return (
    <>
      <SectionHeader back={<BackLink href="/settings" label={t("action.back")} />} title={t("notif.title")} />
      {q.loading && !s ? <Skeleton className="h-48 rounded-[20px]" /> : s ? (
        <div className="space-y-3.5">
          <OrderSoundGroup expert={!store} />
          <Group title={t("notif.channels")}>
            <ListRow icon={<Mail />} title={t("notif.email")} meta={t("notif.email.body")} trail={<Switch checked={s.prefs.email} onCheckedChange={(v) => save({ email: v })} label={t("notif.email")} />} />
          </Group>
          {orderKinds.length ? <Group title={t("notif.group.orders")}>{orderKinds.map(row)}</Group> : null}
          <Group title={orderKinds.length ? t("notif.group.other") : t("notif.kinds")} footer={t("notif.kinds.body")}>{otherKinds.map(row)}</Group>
        </div>
      ) : null}
    </>
  )
}
