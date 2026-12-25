import { useCallback, useEffect } from "react"
import { StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { BitbankerKycBridge } from "@/components/bitbanker-kyc-bridge"
import { PageSkeleton } from "@/components/page-skeleton"
import { ScreenScroll } from "@/components/screen"
import { AppText } from "@/components/ui/app-text"
import { Badge, type BadgeTone } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Icon, type IconName } from "@/components/ui/icon"
import { IconWell, ListGroup, ListRow } from "@/components/ui/list-row"
import { useAuth } from "@/lib/auth-context"
import { colors, radius, space } from "@/lib/theme"
import { useBitbankerEligibility } from "@/lib/use-bitbanker-eligibility"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useKycSubmissions, type KycSubmission } from "@/lib/use-kyc-submissions"

type HubStatus = "verified" | "checking" | "rejected" | "needed"

const LOOK: Record<HubStatus, { icon: IconName; bg: string; fg: string }> = {
  verified: { icon: "shield", bg: colors.successSurface, fg: colors.successText },
  checking: { icon: "clock", bg: colors.warningSurface, fg: colors.warningText },
  rejected: { icon: "info", bg: colors.dangerSurface, fg: colors.dangerText },
  needed: { icon: "shield", bg: colors.primaryTint, fg: colors.primaryText },
}
const READY: { key: "ready1" | "ready2" | "ready3"; icon: IconName }[] = [
  { key: "ready1", icon: "idCard" },
  { key: "ready2", icon: "phone" },
  { key: "ready3", icon: "camera" },
]
const REASON: Record<string, string> = { passport: "reasonPassport", phone: "reasonPhone", passport_used: "reasonPassportUsed", tax_id: "reasonTaxId" }

/** One task: the identity check that unlocks Send (design card MobileVerify). Documents below it are optional. */
export default function VerificationHubScreen() {
  const { t } = useTranslation("app")
  const router = useRouter()
  const { user } = useAuth()
  const { data: eligibility, loading, revalidate, revalidateFromPartner } = useBitbankerEligibility(user?.id)
  const { data: subs, revalidate: revalidateSubs } = useKycSubmissions(user?.id)

  useEffect(() => {
    void revalidateFromPartner()
  }, [revalidateFromPartner])
  useFocusRevalidate(() => {
    void revalidate()
    void revalidateSubs()
  })
  const onStatusChange = useCallback(() => void revalidate(), [revalidate])

  if (loading && !eligibility) {
    return (
      <ScreenScroll edges={["left", "right"]}>
        <PageSkeleton variant="form" />
      </ScreenScroll>
    )
  }

  const status: HubStatus = eligibility?.isVerifiedForSbp ? "verified" : eligibility?.status === "checking" ? "checking" : eligibility?.status === "not_verified" ? "rejected" : "needed"
  const look = LOOK[status]
  const title = {
    verified: t("verification.hubStatusVerifiedTitle"),
    checking: t("verification.hubStatusPendingTitle"),
    rejected: t("verification.kycBridge.rejected"),
    needed: t("verification.hubStatusNeededTitle"),
  }[status]
  const reasons = eligibility?.reasons?.length ? eligibility.reasons : ["other"]
  const lines = status === "needed" ? [t("verification.hubStatusNeededBody")] : status === "checking" ? [t("verification.hubStatusPendingBody")] : status === "rejected" ? reasons.map((r) => t(`verification.kycBridge.${REASON[r] ?? "reasonOther"}`)) : []

  const documentBadge = (type: KycSubmission["type"]) => {
    const s = (subs || []).find((x) => x.type === type)?.status
    const [label, tone]: [string, BadgeTone] = s === "approved" ? [t("kyc.verified", { ns: "common" }), "success"] : s === "in_review" || s === "pending" ? [t("kyc.inReview", { ns: "common" }), "warning"] : s === "rejected" ? [t("kyc.rejected", { ns: "common" }), "danger"] : ["", "neutral"]
    return label ? <Badge label={label} tone={tone} /> : null
  }

  return (
    <ScreenScroll edges={["left", "right"]}>
      <View style={styles.card}>
        <View style={[styles.icon, { backgroundColor: look.bg }]}>
          <Icon name={look.icon} size={28} color={look.fg} strokeWidth={2} />
        </View>
        <AppText variant="headline" style={styles.center} accessibilityRole="header">{title}</AppText>
        {lines.map((l) => (
          <AppText key={l} tone="muted" style={styles.center}>{l}</AppText>
        ))}
        {status === "needed" ? (
          <View style={styles.ready}>
            {READY.map((r) => (
              <View key={r.key} style={styles.readyRow}>
                <IconWell><Icon name={r.icon} size={18} color={colors.neutralText} /></IconWell>
                <AppText style={styles.readyText}>{t(`verification.kycBridge.${r.key}`)}</AppText>
              </View>
            ))}
          </View>
        ) : null}
      </View>

      <View style={styles.action}>
        {status === "verified" ? (
          <Button size="lg" label={t("verification.bitbanker.goToSend")} onPress={() => router.replace("/send" as never)} />
        ) : (
          <BitbankerKycBridge
            onStatusChange={onStatusChange}
            renderTrigger={({ onPress, loading: busy, label, canContinue }) =>
              status === "checking" && !canContinue ? null : (
                <>
                  <Button size="lg" variant={status === "checking" ? "secondary" : "primary"} label={label} busy={busy} onPress={onPress} />
                  {status === "checking" ? null : <AppText variant="meta" tone="muted" style={styles.center}>{t("verification.kycBridge.privacy")}</AppText>}
                </>
              )
            }
          />
        )}
      </View>

      <ListGroup title={t("verification.optionalSection")}>
        <ListRow leading={<IconWell><Icon name="idCard" size={18} color={colors.neutralText} /></IconWell>} title={t("verification.identityTitle")} onPress={() => router.push("/verification/identity")} trailing={documentBadge("identity")} />
        <ListRow leading={<IconWell><Icon name="home" size={18} color={colors.neutralText} /></IconWell>} title={t("verification.addressInformation")} onPress={() => router.push("/verification/address")} trailing={documentBadge("address")} />
      </ListGroup>
    </ScreenScroll>
  )
}

const styles = StyleSheet.create({
  card: { marginTop: 4, alignItems: "center", gap: 8, borderRadius: radius.card, backgroundColor: colors.surface, paddingHorizontal: 20, paddingVertical: 24 },
  icon: { width: 56, height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", marginBottom: 6 },
  center: { textAlign: "center" },
  ready: { alignSelf: "stretch", gap: 12, marginTop: 12, paddingTop: 20, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  readyRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  readyText: { flex: 1 },
  action: { marginTop: space.lg, marginBottom: 28, gap: 12 },
})
