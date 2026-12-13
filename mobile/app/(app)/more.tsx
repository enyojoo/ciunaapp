import { useEffect, useMemo, useState } from "react"
import { StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import Constants from "expo-constants"
import { useTranslation } from "react-i18next"
import { ScreenScroll } from "@/components/screen"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Avatar } from "@/components/avatar"
import { RegionLanguageRow } from "@/components/region-language-sheet"
import { AppText, Badge, Icon, IconWell, ListGroup, ListRow, PressableScale, type BadgeTone, type IconName } from "@/components/ui"
import { useAuth } from "@/lib/auth-context"
import { hasPin } from "@/lib/pin"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useBitbankerEligibility } from "@/lib/use-bitbanker-eligibility"
import { colors, radius, space, type as typeSize } from "@/lib/theme"

function RowIcon({ name, tint }: { name: IconName; tint?: string }) {
  return (
    <IconWell>
      <Icon name={name} size={18} color={tint ?? colors.neutralText} />
    </IconWell>
  )
}

/** A square shortcut for the places people open most from Account. */
export default function AccountScreen() {
  const { t } = useTranslation("common")
  const { t: tApp } = useTranslation("app")
  const { signOut, profile, user } = useAuth()
  const router = useRouter()
  const [pinSet, setPinSet] = useState(false)
  const [confirmOut, setConfirmOut] = useState(false)
  const [signingOut, setSigningOut] = useState(false)
  const { data: eligibility, revalidate } = useBitbankerEligibility(user?.id)

  useFocusRevalidate(() => void revalidate())

  useEffect(() => {
    if (!user) return
    void hasPin(user.id).then(setPinSet)
  }, [user])

  const verified = eligibility?.isVerifiedForSbp ?? false
  const inReview = eligibility?.status === "checking"

  const kycTone: BadgeTone = verified ? "success" : inReview ? "warning" : eligibility?.status === "not_verified" ? "danger" : "neutral"
  const kycLabel = useMemo(() => {
    if (verified) return t("kyc.verified")
    if (inReview) return t("kyc.inReview")
    if (eligibility?.status === "not_verified") return t("kyc.rejected")
    if (eligibility?.status === "unavailable") return t("kyc.pending")
    return t("kyc.takeAction")
  }, [eligibility, verified, inReview, t])

  const name = [profile?.first_name, profile?.last_name].filter(Boolean).join(" ") || "Account"

  const confirmSignOut = async () => {
    setSigningOut(true)
    try {
      await signOut()
    } finally {
      setSigningOut(false)
      setConfirmOut(false)
    }
  }

  return (
    <ScreenScroll contentStyle={styles.content}>
      <AppText variant="largeTitle" accessibilityRole="header" style={styles.title}>
        {t("nav.account", { defaultValue: "Account" })}
      </AppText>

      {/* Who you are, and whether you can send money yet. Tapping opens Profile. */}
      <PressableScale onPress={() => router.push("/profile")} scaleTo={0.985} accessibilityRole="button" accessibilityLabel={name} style={styles.identity}>
        <Avatar name={name} size={56} uri={profile?.avatar_url} />
        <View style={styles.identityBody}>
          <AppText variant="title" numberOfLines={1}>
            {name}
          </AppText>
          {profile?.email ? (
            <AppText variant="meta" tone="muted" numberOfLines={1}>
              {profile.email}
            </AppText>
          ) : null}
        </View>
        <Badge label={verified ? t("kyc.verified") : inReview ? t("kyc.inReview") : tApp("account.notVerified", { defaultValue: "Not verified" })} tone={verified ? "success" : inReview ? "warning" : "neutral"} />
      </PressableScale>

      {!verified && !inReview ? (
        <PressableScale onPress={() => router.push("/verification")} scaleTo={0.985} accessibilityRole="button" style={styles.verify}>
          <View style={styles.verifyIcon}>
            <Icon name="shield" size={20} color={colors.primaryText} />
          </View>
          <View style={styles.verifyBody}>
            <AppText variant="bodyStrong">{tApp("account.nudgeTitle", { defaultValue: "Verify to raise your limit" })}</AppText>
            <AppText variant="meta" tone="muted">
              {tApp("account.nudgeBody", { defaultValue: "Takes about 3 minutes" })}
            </AppText>
          </View>
          <View style={styles.startPill}>
            <AppText variant="label" style={{ color: colors.surface }}>{tApp("account.start", { defaultValue: "Start" })}</AppText>
          </View>
        </PressableScale>
      ) : null}

      <ListGroup title={tApp("account.groupMoney", { defaultValue: "Money" })}>
        <ListRow leading={<RowIcon name="bank" />} title={t("more.recipients")} onPress={() => router.push("/recipients")} />
        <ListRow leading={<RowIcon name="gauge" />} title={tApp("limits.title", { defaultValue: "Limits" })} onPress={() => router.push("/limits" as never)} />
      </ListGroup>

      <ListGroup title={tApp("account.groupApp", { defaultValue: "App" })}>
        <RegionLanguageRow />
        <ListRow leading={<RowIcon name="bell" />} title={tApp("more.notifications", { defaultValue: "Notifications" })} onPress={() => router.push("/notifications" as never)} />
        <ListRow leading={<RowIcon name="heart" />} title={tApp("favourites.title", { defaultValue: "Favourites" })} onPress={() => router.push("/favourites" as never)} />
      </ListGroup>

      <ListGroup title={tApp("account.groupSafety", { defaultValue: "Security" })}>
        <ListRow leading={<RowIcon name="shield" />} title={t("more.accountVerification")} onPress={() => router.push("/verification")} trailing={<Badge label={kycLabel} tone={kycTone} />} />
        <ListRow
          leading={<RowIcon name="lock" />}
          title={tApp("more.security", { defaultValue: "Security" })}
          value={pinSet ? tApp("security.on", { defaultValue: "On" }) : tApp("security.off", { defaultValue: "Off" })}
          onPress={() => router.push("/security" as never)}
        />
      </ListGroup>

      <ListGroup title={tApp("account.groupHelp", { defaultValue: "Help" })}>
        <ListRow leading={<RowIcon name="help" />} title={t("more.support")} onPress={() => router.push("/support")} />
        <ListRow leading={<RowIcon name="gift" />} title={tApp("account.invite", { defaultValue: "Invite friends" })} onPress={() => router.push("/referrals")} />
        <ListRow leading={<RowIcon name="document" />} title={t("more.legal", { defaultValue: "Legal" })} onPress={() => router.push("/legal" as never)} />
      </ListGroup>

      {/* Log out stands alone at the end, red, and always asks first. */}
      <ListGroup>
        <ListRow
          leading={
            <IconWell tone="danger">
              <Icon name="logout" size={18} color={colors.dangerText} />
            </IconWell>
          }
          title={tApp("account.logOut", { defaultValue: "Log out" })}
          destructive
          chevron={false}
          onPress={() => setConfirmOut(true)}
        />
      </ListGroup>

      <AppText variant="meta" tone="subtle" style={styles.version}>
        {t("more.version", { version: Constants.expoConfig?.version || "1.0.0" })}
      </AppText>

      <ConfirmDialog
        open={confirmOut}
        title={t("more.signOutTitle")}
        description={t("more.signOutDescription")}
        confirmLabel={tApp("account.logOut", { defaultValue: "Log out" })}
        cancelLabel={t("more.cancel")}
        destructive
        busy={signingOut}
        onConfirm={() => void confirmSignOut()}
        onCancel={() => setConfirmOut(false)}
      />
    </ScreenScroll>
  )
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter },
  title: { paddingTop: space.xs, paddingBottom: space.md },
  identity: { flexDirection: "row", alignItems: "center", gap: space.md, paddingVertical: space.md, marginBottom: space.md },
  identityBody: { flex: 1, minWidth: 0 },
  startPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.primary },
  verify: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg, borderRadius: radius.card, backgroundColor: colors.primaryTint, borderWidth: 1, borderColor: colors.primaryBorder, marginBottom: space.lg },
  verifyIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface },
  verifyBody: { flex: 1, minWidth: 0, gap: 2 },
  version: { textAlign: "center", marginTop: -space.sm },
})
