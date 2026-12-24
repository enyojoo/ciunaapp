import { useEffect, useState } from "react"
import { StyleSheet, Switch, Text, View } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListGroup, ListRow, IconWell } from "@/components/ui/list-row"
import { Icon, type IconName } from "@/components/ui/icon"
import { ScreenScroll } from "@/components/screen"
import { useAuth } from "@/lib/auth-context"
import { useToast } from "@/components/toast-provider"
import { authJson } from "@/lib/social-api"
import { biometricAvailable, biometricEnabled, clearPin, hasPin, setBiometricEnabled } from "@/lib/pin"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { colors, radius, type as typeSize, ui } from "@/lib/theme"

type Device = { id: string; device: string | null; current: boolean; lastSeenAt: string }

/** App lock settings: the optional PIN (on or off, change) and Face ID or fingerprint unlock. */
export default function SecurityScreen() {
  const { t, i18n } = useTranslation("app")
  const router = useRouter()
  const { user } = useAuth()
  const [pinOn, setPinOn] = useState(false)
  const [bio, setBio] = useState(false)
  const [bioAvail, setBioAvail] = useState(false)
  const [confirmOff, setConfirmOff] = useState(false)
  const [confirmOthers, setConfirmOthers] = useState(false)
  const [othersBusy, setOthersBusy] = useState(false)
  const { showError, showSuccess } = useToast()
  // Empty until the server has the device list; the sign-out-everywhere-else row works either way.
  const [devices, setDevices] = useState<Device[]>([])
  const [signOutOne, setSignOutOne] = useState<Device | null>(null)

  const loadDevices = () =>
    void authJson<{ sessions?: Device[] }>("/api/account/sessions")
      .then((r) => setDevices(r.sessions || []))
      .catch(() => undefined)

  const deviceTitle = (d: Device) => d.device || t("security.unknownDevice", { defaultValue: "Unknown device" })
  const deviceSeen = (d: Device) =>
    d.current
      ? t("security.thisDevice", { defaultValue: "This device" })
      : t("security.lastActive", { date: new Date(d.lastSeenAt).toLocaleDateString(i18n.language, { day: "numeric", month: "short" }), defaultValue: "Last active {{date}}" })

  const load = async () => {
    if (!user) return
    setPinOn(await hasPin(user.id))
    setBio(await biometricEnabled(user.id))
    setBioAvail(await biometricAvailable())
  }
  useEffect(() => {
    void load()
    loadDevices()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when the signed-in user changes
  }, [user?.id])
  useFocusRevalidate(() => {
    void load()
    loadDevices()
  })

  const togglePin = (on: boolean) => {
    if (on) router.push("/pin-setup?mode=create" as never)
    else setConfirmOff(true)
  }

  return (
    <ScreenScroll edges={["left", "right", "bottom"]} contentStyle={NARROW_COLUMN}>
      <Text style={[ui.subtitle, styles.lead]}>{t("security.lead")}</Text>
      <ListGroup>
        <ListRow
          leading={<RowIcon name="lock" />}
          title={t("security.pin")}
          subtitle={t("security.pinHint")}
          wrap
          trailing={<Switch value={pinOn} onValueChange={togglePin} trackColor={{ true: colors.primary, false: colors.inputEdge }} thumbColor={colors.onPrimary} {...({ activeThumbColor: colors.onPrimary } as object)} accessibilityLabel={t("security.pin")} />}
          chevron={false}
        />
        {pinOn ? <ListRow leading={<RowIcon name="lock" />} title={t("security.changePin")} onPress={() => router.push("/pin-setup?mode=change" as never)} /> : null}
        {pinOn && bioAvail ? (
          <ListRow
            leading={<RowIcon name="account" />}
            title={t("security.biometric")}
            subtitle={t("security.biometricHint")}
            wrap
            trailing={
              <Switch
                value={bio}
                onValueChange={(v) => {
                  setBio(v)
                  if (user) void setBiometricEnabled(user.id, v)
                }}
                trackColor={{ true: colors.primary, false: colors.inputEdge }}
                thumbColor={colors.onPrimary} {...({ activeThumbColor: colors.onPrimary } as object)}
                accessibilityLabel={t("security.biometric")}
              />
            }
            chevron={false}
          />
        ) : null}
      </ListGroup>
      <ListGroup title={t("security.devicesTitle", { defaultValue: "Devices" })}>
        {devices.map((d) => (
          <ListRow
            key={d.id}
            leading={<RowIcon name="account" />}
            title={deviceTitle(d)}
            subtitle={deviceSeen(d)}
            wrap
            chevron={false}
            trailing={d.current ? undefined : <Text style={styles.link}>{t("security.signOutOne", { defaultValue: "Sign out" })}</Text>}
            onPress={d.current ? undefined : () => setSignOutOne(d)}
          />
        ))}
        <ListRow
          leading={<RowIcon name="account" />}
          title={t("security.signOutOthers", { defaultValue: "Sign out of other devices" })}
          subtitle={t("security.signOutOthersHint", { defaultValue: "This phone stays signed in. Anyone using your account elsewhere is signed out." })}
          wrap
          onPress={() => setConfirmOthers(true)}
        />
      </ListGroup>
      <ConfirmDialog
        open={Boolean(signOutOne)}
        title={t("security.signOutOneTitle", { device: signOutOne ? deviceTitle(signOutOne) : "", defaultValue: "Sign out {{device}}?" })}
        description={t("security.signOutOneBody", { defaultValue: "It will need to sign in again. This can take up to an hour." })}
        confirmLabel={t("security.signOutOne", { defaultValue: "Sign out" })}
        cancelLabel={t("security.keep")}
        destructive
        onCancel={() => setSignOutOne(null)}
        onConfirm={() => {
          const id = signOutOne?.id
          setSignOutOne(null)
          if (!id) return
          authJson(`/api/account/sessions/${id}`, { method: "DELETE" })
            .then(loadDevices)
            .catch(() => showError(t("errors.generic", { defaultValue: "Something went wrong. Please try again." })))
        }}
      />
      <ConfirmDialog
        open={confirmOthers}
        title={t("security.signOutOthersTitle", { defaultValue: "Sign out of other devices?" })}
        description={t("security.signOutOthersBody", { defaultValue: "Every other phone or browser signed in to your account will be signed out. This one stays signed in." })}
        confirmLabel={othersBusy ? "…" : t("security.signOutOthersConfirm", { defaultValue: "Sign them out" })}
        cancelLabel={t("security.keep")}
        destructive
        onCancel={() => setConfirmOthers(false)}
        onConfirm={() => {
          setOthersBusy(true)
          authJson("/api/auth/sign-out-others", { method: "POST", body: {} })
            .then(() => {
              showSuccess(t("security.signedOutOthers", { defaultValue: "Other devices are signed out." }))
              loadDevices()
            })
            .catch(() => showError(t("errors.generic", { defaultValue: "Something went wrong. Please try again." })))
            .finally(() => {
              setOthersBusy(false)
              setConfirmOthers(false)
            })
        }}
      />
      <ConfirmDialog
        open={confirmOff}
        title={t("security.offTitle")}
        description={t("security.offBody")}
        confirmLabel={t("security.turnOff")}
        cancelLabel={t("security.keep")}
        destructive
        onCancel={() => setConfirmOff(false)}
        onConfirm={() => {
          setConfirmOff(false)
          if (user) void clearPin(user.id).then(() => setPinOn(false))
        }}
      />
    </ScreenScroll>
  )
}

function RowIcon({ name }: { name: IconName }) {
  return (
    <IconWell>
      <Icon name={name} size={18} color={colors.neutralText} />
    </IconWell>
  )
}

const styles = StyleSheet.create({
  lead: { marginTop: 6, marginBottom: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 64, paddingHorizontal: 14, paddingVertical: 10 },
  rowLine: { borderBottomWidth: 1, borderBottomColor: colors.border },
  text: { flex: 1 },
  label: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  hint: { marginTop: 2, fontSize: typeSize.meta, color: colors.muted },
  link: { minHeight: 44, textAlignVertical: "center", fontSize: typeSize.body, fontWeight: "700", color: colors.primaryText },
})
