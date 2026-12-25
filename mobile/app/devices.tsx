import { useState } from "react"
import { StyleSheet, View } from "react-native"
import { StatusBar } from "expo-status-bar"
import { useTranslation } from "react-i18next"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { RoundFlag } from "@/components/flag-icon"
import { LoadError } from "@/components/load-error"
import { ScreenScroll } from "@/components/screen"
import { useToast } from "@/components/toast-provider"
import { AppText } from "@/components/ui/app-text"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { IconWell, ListGroup } from "@/components/ui/list-row"
import { Skeleton } from "@/components/ui/skeleton"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { useAuth } from "@/lib/auth-context"
import { reportDevice } from "@/lib/device-seen"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { authJson } from "@/lib/social-api"
import { colors, space } from "@/lib/theme"
import { useCachedQuery } from "@/lib/use-cached-query"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useLargeText } from "@/lib/use-large-text"

type Device = { id: string; device: string | null; kind?: "phone" | "computer"; country?: string | null; place?: string | null; current: boolean; lastSeenAt: string }
type Devices = { enabled: boolean; sessions: Device[] }

/** Where the account is signed in: this device first, then the others, each with its own Sign out. */
export default function DevicesScreen() {
  const { t, i18n } = useTranslation("app")
  const { user } = useAuth()
  const { showError, showSuccess } = useToast()
  const [asking, setAsking] = useState<Device | "others" | null>(null)
  const [busy, setBusy] = useState(false)
  const lang = (i18n.language || "en").slice(0, 2)

  const { data, loading, error, revalidate, mutate } = useCachedQuery<Devices>(
    user ? `ciuna_devices_${user.id}_${lang}` : null,
    async () => {
      if (user) await reportDevice(user.id) // So this device is in the list with its name and place.
      return authJson<Devices>(`/api/account/sessions?lang=${lang}`)
    },
    { ttlMs: 30_000 },
  )
  useFocusRevalidate(revalidate)

  const sessions = data?.sessions ?? []
  const own = sessions.find((d) => d.current)
  const others = sessions.filter((d) => !d.current)
  const nameOf = (d: Device) => d.device || t("security.unknownDevice", { defaultValue: "Unknown device" })
  const seen = (d: Device) =>
    t("security.lastActive", {
      // The time matters for a recent use; for an old one the day is enough.
      date: new Date(d.lastSeenAt).toLocaleString(i18n.language, { day: "numeric", month: "short", ...(Date.now() - Date.parse(d.lastSeenAt) < 7 * 86_400_000 ? { hour: "numeric", minute: "2-digit" } : null) }),
      defaultValue: "Active {{date}}",
    })

  const signOut = async () => {
    const target = asking
    if (!target || busy) return
    setBusy(true)
    try {
      if (target === "others") await authJson("/api/auth/sign-out-others", { method: "POST", body: {} })
      else await authJson(`/api/account/sessions/${target.id}`, { method: "DELETE" })
      if (data) mutate({ ...data, sessions: sessions.filter((d) => d.current || (target !== "others" && d.id !== target.id)) })
      showSuccess(target === "others" ? t("security.signedOutOthers", { defaultValue: "Other devices are signed out." }) : t("security.signedOutOne", { device: nameOf(target), defaultValue: "{{device}} is signed out." }))
    } catch {
      showError(t("errors.generic", { defaultValue: "Something went wrong. Please try again." }))
    } finally {
      setBusy(false)
      setAsking(null)
      void revalidate()
    }
  }

  const showBar = Boolean(data) && (others.length > 0 || !data?.enabled)
  return (
    <View style={styles.flex}>
      <StatusBar style="dark" />
      <ScreenScroll edges={["left", "right"]} contentStyle={{ ...NARROW_COLUMN, paddingBottom: showBar ? 120 : 40 }}>
        <AppText variant="body" tone="muted" style={styles.lead}>
          {data && !data.enabled
            ? t("security.devicesNotReady", { defaultValue: "The device list isn't available yet. You can still sign out all other devices." })
            : t("security.devicesLead", { defaultValue: "Where your account is signed in. Places are approximate." })}
        </AppText>
        {error && !data ? <LoadError onRetry={() => void revalidate()} /> : null}
        {loading && !data ? (
          <View style={styles.groups} accessibilityLabel={t("common.loading", { defaultValue: "Loading" })}>
            <Skeleton rounded={20} height={92} />
            <Skeleton rounded={20} height={184} />
          </View>
        ) : null}
        {data?.enabled ? (
          <View>
            {own ? (
              <ListGroup title={t("security.thisDevice", { defaultValue: "This device" })}>
                <DeviceRow device={own} name={nameOf(own)} seen={t("security.activeNow", { defaultValue: "Active now" })} />
              </ListGroup>
            ) : null}
            <ListGroup title={t("security.otherDevices", { defaultValue: "Other devices" })}>
              {others.length === 0 ? (
                <AppText variant="meta" tone="muted" style={styles.none}>
                  {t("security.noOthers", { defaultValue: "No other device is signed in." })}
                </AppText>
              ) : (
                others.map((d) => <DeviceRow key={d.id} device={d} name={nameOf(d)} seen={seen(d)} onSignOut={() => setAsking(d)} />)
              )}
            </ListGroup>
          </View>
        ) : null}
      </ScreenScroll>
      {showBar ? (
        <StickyActionBar>
          <Button size="lg" variant="secondary" label={t("security.signOutOthers", { defaultValue: "Sign out other devices" })} onPress={() => setAsking("others")} />
        </StickyActionBar>
      ) : null}
      <ConfirmDialog
        open={asking !== null}
        title={asking === "others" ? t("security.signOutOthersTitle", { defaultValue: "Sign out of other devices?" }) : t("security.signOutOneTitle", { device: asking ? nameOf(asking) : "", defaultValue: "Sign out {{device}}?" })}
        description={
          asking === "others"
            ? t("security.signOutOthersBody", { defaultValue: "Every other phone or browser signed in to your account will be signed out. This one stays signed in." })
            : t("security.signOutOneBody", { defaultValue: "It will need to sign in again." })
        }
        confirmLabel={t("security.signOutOne", { defaultValue: "Sign out" })}
        cancelLabel={t("security.signOutCancel", { defaultValue: "Cancel" })}
        destructive
        busy={busy}
        onCancel={() => setAsking(null)}
        onConfirm={() => void signOut()}
      />
    </View>
  )
}

function DeviceRow({ device, name, seen, onSignOut }: { device: Device; name: string; seen: string; onSignOut?: () => void }) {
  const { t } = useTranslation("app")
  const stacked = useLargeText()
  const button = onSignOut ? (
    <Button size="sm" variant="secondary" fullWidth={false} label={t("security.signOutOne", { defaultValue: "Sign out" })} accessibilityHint={name} onPress={onSignOut} />
  ) : null
  return (
    <View style={styles.row}>
      <IconWell size={40}>
        <Icon name={device.kind === "computer" ? "laptop" : "phone"} size={20} color={colors.neutralText} />
      </IconWell>
      <View style={styles.text}>
        <AppText variant="bodyStrong">{name}</AppText>
        {device.place ? (
          <View style={styles.place}>
            {device.country ? <RoundFlag iso2={device.country} size={16} /> : null}
            <AppText variant="meta" tone="muted" style={styles.placeText}>
              {device.place}
            </AppText>
          </View>
        ) : null}
        <AppText variant="meta" tone="muted">{seen}</AppText>
        {stacked && button ? <View style={styles.buttonUnder}>{button}</View> : null}
      </View>
      {stacked || !button ? null : <View>{button}</View>}
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  lead: { marginTop: 6, marginBottom: 16 },
  groups: { gap: space.lg },
  row: { flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  text: { flex: 1, minWidth: 0, gap: 2 },
  place: { flexDirection: "row", alignItems: "center", gap: 6 },
  placeText: { flexShrink: 1 },
  none: { paddingHorizontal: space.lg, paddingVertical: space.lg },
  buttonUnder: { marginTop: space.sm, alignItems: "flex-start" },
})
