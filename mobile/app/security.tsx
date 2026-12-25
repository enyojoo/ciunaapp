import { useEffect, useState } from "react"
import { StyleSheet, Switch, Text, View } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { ListGroup, ListRow, IconWell } from "@/components/ui/list-row"
import { Icon, type IconName } from "@/components/ui/icon"
import { ScreenScroll } from "@/components/screen"
import { useAuth } from "@/lib/auth-context"
import { biometricAvailable, biometricEnabled, clearPin, hasPin, setBiometricEnabled } from "@/lib/pin"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { colors, radius, type as typeSize, ui } from "@/lib/theme"

/** App lock settings: the optional PIN (on or off, change), Face ID or fingerprint unlock, and the way to the signed-in devices. */
export default function SecurityScreen() {
  const { t } = useTranslation("app")
  const router = useRouter()
  const { user } = useAuth()
  const [pinOn, setPinOn] = useState(false)
  const [bio, setBio] = useState(false)
  const [bioAvail, setBioAvail] = useState(false)
  const [confirmOff, setConfirmOff] = useState(false)

  const load = async () => {
    if (!user) return
    setPinOn(await hasPin(user.id))
    setBio(await biometricEnabled(user.id))
    setBioAvail(await biometricAvailable())
  }
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reload when the signed-in user changes
  }, [user?.id])
  useFocusRevalidate(() => {
    void load()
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
        <ListRow
          leading={<RowIcon name="laptop" />}
          title={t("security.signedInTitle", { defaultValue: "Signed-in devices" })}
          subtitle={t("security.signedInHint", { defaultValue: "See where your account is open and sign out any device." })}
          wrap
          prefetch="/devices"
          onPress={() => router.push("/devices" as never)}
        />
      </ListGroup>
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
})
