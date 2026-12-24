"use client"
import * as React from "react"
import { Bell, Bolt, Switch } from "@ciuna/ui-web"
import { Group, ListRow } from "@/components/money/ui"
import { alertsOn, chime, setAlertsOn, unlockSound } from "@/lib/order-alerts"
import { useT } from "@/lib/i18n"

/** The repeating new-order alert on this device. */
export function OrderSoundGroup({ expert }: { expert: boolean }) {
  const { t } = useT()
  const [on, setOn] = React.useState(true)
  const [permission, setPermission] = React.useState<NotificationPermission | null>(null)
  React.useEffect(() => {
    setOn(alertsOn())
    setPermission(typeof Notification === "undefined" ? null : Notification.permission)
  }, [])
  const label = t(expert ? "alerts.sound.bookings" : "alerts.sound.orders")

  function toggle(next: boolean) {
    setOn(next)
    setAlertsOn(next)
    if (next) { unlockSound(); window.setTimeout(chime, 100) }
  }

  return (
    <Group title={t("alerts.device")} footer={t("alerts.sound.footer")}>
      <ListRow icon={<Bolt aria-hidden />} title={label} meta={t("alerts.sound.repeat")} trail={<Switch checked={on} onCheckedChange={toggle} label={label} />} />
      {on && permission === "default" ? <ListRow icon={<Bell aria-hidden />} title={t("alerts.browser.allow")} meta={t("alerts.browser.hint")} chevron onClick={() => void Notification.requestPermission().then(setPermission)} /> : null}
      {on && permission === "denied" ? <ListRow icon={<Bell aria-hidden />} title={t("alerts.browser.blocked")} meta={t("alerts.browser.blockedHint")} /> : null}
    </Group>
  )
}
