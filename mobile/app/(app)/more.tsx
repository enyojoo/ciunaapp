import { useEffect, useMemo, useState } from "react"
import { Pressable, StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import Constants from "expo-constants"
import { useTranslation } from "react-i18next"
import { ScreenScroll } from "@/components/screen"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Avatar } from "@/components/avatar"
import { MyCommunitiesRow } from "@/components/my-communities"
import { RegionLanguageRow } from "@/components/region-language-sheet"
import { AppText, Badge, Button, Icon, IconWell, ListGroup, ListRow, PressableScale, type BadgeTone, type IconName } from "@/components/ui"
import { useAuth } from "@/lib/auth-context"
import { authJson } from "@/lib/social-api"
import { useCachedQuery } from "@/lib/use-cached-query"
import { formatMoney } from "@/lib/money"
import { hasPin } from "@/lib/pin"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useBitbankerEligibility } from "@/lib/use-bitbanker-eligibility"
import { colors, radius, space, type as typeSize } from "@/lib/theme"
import { ACCOUNT_WARM_ROUTES, useWarmRoutes } from "@/lib/use-warm-routes"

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
  useWarmRoutes(ACCOUNT_WARM_ROUTES)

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

  // The Limits row shows the monthly limit; the Invite row shows the reward when the programme pays a fixed amount.
  const limits = useCachedQuery<{ current: { monthly_amount: number; currency: string } | null }>(user ? `ciuna_limits_${user.id}` : null, () => authJson("/api/limits"), { ttlMs: 60_000 })
  const limitValue = limits.data?.current ? formatMoney(limits.data.current.monthly_amount, limits.data.current.currency) : undefined
  const referral = useCachedQuery<{ program?: { mode: string; reward_amount: number; policy_currency: string } }>(user ? `ciuna_referrals_me_${user.id}` : null, () => authJson("/api/referrals/me"), { ttlMs: 120_000 })
  const inviteValue = referral.data?.program?.mode === "threshold" ? tApp("account.inviteEach", { amount: formatMoney(referral.data.program.reward_amount, referral.data.program.policy_currency), defaultValue: "{{amount}} each" }) : undefined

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
    <ScreenScroll contentStyle={styles.content} collapsingTitle={t("nav.account", { defaultValue: "Account" })}>
      <AppText variant="largeTitle" accessibilityRole="header" style={styles.title}>
        {t("nav.account", { defaultValue: "Account" })}
      </AppText>

      {/* Who you are, and whether you can send money yet. Tapping opens Profile. */}
      <View style={styles.identity}>
        <PressableScale prefetch="/profile" onPress={() => router.push("/profile")} scaleTo={0.985} accessibilityRole="button" accessibilityLabel={name} style={styles.identityTap}>
          <Avatar name={name} size={56} uri={profile?.avatar_url} />
          <View style={styles.identityBody}>
            <AppText variant="title">
              {name}
            </AppText>
            {profile?.email ? (
              <AppText variant="meta" tone="muted">
                {profile.email}
              </AppText>
            ) : null}
          </View>
        </PressableScale>
        <Pressable onPress={() => router.push("/verification")} hitSlop={8} accessibilityRole="button" accessibilityLabel={t("more.accountVerification")}>
          <Badge label={verified ? t("kyc.verified") : inReview ? t("kyc.inReview") : tApp("account.notVerified", { defaultValue: "Not verified" })} tone={verified ? "success" : "warning"} />
        </Pressable>
      </View>

      {!verified && !inReview ? (
        <View style={styles.verify}>
          <Icon name="shield" size={24} color={colors.primaryText} />
          <View style={styles.verifyBody}>
            <AppText variant="bodyStrong">{tApp("account.nudgeTitle", { defaultValue: "Verify to send money" })}</AppText>
            <AppText variant="meta" tone="muted">
              {tApp("account.nudgeBody", { defaultValue: "Needed once for bank transfers. About 3 minutes." })}
            </AppText>
          </View>
          <Button size="sm" fullWidth={false} label={tApp("account.start", { defaultValue: "Start" })} onPress={() => router.push("/verification")} />
        </View>
      ) : null}

      <ListGroup title={tApp("account.groupMoney", { defaultValue: "Money" })}>
        <ListRow leading={<RowIcon name="account" />} title={t("more.recipients")} prefetch="/recipients" onPress={() => router.push("/recipients")} />
        <ListRow leading={<RowIcon name="shield" />} title={tApp("limits.title", { defaultValue: "Limits" })} value={limitValue} prefetch="/limits" onPress={() => router.push("/limits" as never)} />
      </ListGroup>

      <ListGroup title={tApp("account.groupApp", { defaultValue: "App" })}>
        <RegionLanguageRow />
        <MyCommunitiesRow />
        <ListRow leading={<RowIcon name="bell" />} title={tApp("more.notifications", { defaultValue: "Notifications" })} prefetch="/notifications" onPress={() => router.push("/notifications" as never)} />
        <ListRow
          leading={<RowIcon name="lock" />}
          title={tApp("more.security", { defaultValue: "Security" })}
          value={pinSet ? tApp("security.on", { defaultValue: "On" }) : tApp("security.off", { defaultValue: "Off" })}
          prefetch="/security"
          onPress={() => router.push("/security" as never)}
        />
        <ListRow leading={<RowIcon name="heart" />} title={tApp("favourites.title", { defaultValue: "Favourites" })} prefetch="/favourites" onPress={() => router.push("/favourites" as never)} />
      </ListGroup>

      <ListGroup title={tApp("account.groupHelp", { defaultValue: "Help" })}>
        <ListRow leading={<RowIcon name="help" />} title={t("more.support")} prefetch="/support" onPress={() => router.push("/support")} />
        <ListRow leading={<RowIcon name="gift" />} title={tApp("account.invite", { defaultValue: "Invite friends" })} value={inviteValue} prefetch="/referrals" onPress={() => router.push("/referrals")} />
        <ListRow leading={<RowIcon name="document" />} title={t("more.legal", { defaultValue: "Legal" })} prefetch="/legal" onPress={() => router.push("/legal" as never)} />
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
  identityTap: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: space.md },
  identityBody: { flex: 1, minWidth: 0 },
  startPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: radius.pill, backgroundColor: colors.primary },
  verify: { flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg, borderRadius: radius.card, backgroundColor: colors.primaryTint, borderWidth: 1, borderColor: colors.primaryBorder, marginBottom: space.lg },
  verifyIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface },
  verifyBody: { flex: 1, minWidth: 0, gap: 2 },
  version: { textAlign: "center", marginTop: -space.sm },
})
