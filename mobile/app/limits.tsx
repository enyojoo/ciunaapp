import { Pressable, StyleSheet, Text, View } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { LoadError } from "@/components/load-error"
import { ScreenScroll } from "@/components/screen"
import { useAuth } from "@/lib/auth-context"
import type { CurrentLimit } from "@/lib/limit-check"
import { formatCardPrice } from "@/lib/money"
import { authJson } from "@/lib/social-api"
import { useBitbankerEligibility } from "@/lib/use-bitbanker-eligibility"
import { useCachedQuery } from "@/lib/use-cached-query"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { colors, radius, type as typeSize } from "@/lib/theme"

type LimitState = { current: CurrentLimit | null }

/** Ciuna daily and monthly send usage. Identity for Send is Bitbanker KYC on /verification, not a limit ladder. */
export default function LimitsScreen() {
  const { t } = useTranslation("app")
  const router = useRouter()
  const { user } = useAuth()
  const { data, loading, revalidate } = useCachedQuery<LimitState>(user ? `ciuna_limits_${user.id}` : null, () => authJson<LimitState>("/api/limits"), { ttlMs: 60_000 })
  const { data: eligibility, revalidate: revalidateElig } = useBitbankerEligibility(user?.id)
  useFocusRevalidate(() => {
    void revalidate()
    void revalidateElig()
  })

  if (loading && !data) return <View style={styles.skeleton} />
  if (!data) return <LoadError onRetry={() => void revalidate()} />

  const c = data.current
  const canSend = Boolean(eligibility?.isVerifiedForSbp)
  const sendChecking = eligibility?.status === "checking" && !canSend

  const resetsIn = (iso: string) => {
    const minutes = Math.max(1, Math.ceil((new Date(iso).getTime() - Date.now()) / 60_000))
    if (minutes < 60) return t("limits.resetsMinutes", { n: minutes })
    if (minutes <= 48 * 60) return t("limits.resetsHours", { n: Math.ceil(minutes / 60) })
    return t("limits.resetsDays", { n: Math.ceil(minutes / 1440) })
  }

  const meter = (label: string, cap: number, remaining: number, resetsAt: string, currency: string) => {
    const pct = Math.min(100, Math.max(0, ((cap - remaining) / cap) * 100))
    const tone = remaining <= 0 ? colors.danger : pct >= 80 ? colors.warningText : colors.primary
    return (
      <View style={styles.meter}>
        <Text style={styles.label}>{`${label} · ${formatCardPrice(cap, currency)}`}</Text>
        <View style={styles.track} accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{ min: 0, max: 100, now: Math.round(pct) }}>
          {/* A used limit always shows at least a dot. */}
          {pct > 0 ? <View style={[styles.fill, { width: `${pct}%`, backgroundColor: tone }]} /> : null}
        </View>
        <View style={styles.meterFoot}>
          <Text style={styles.meta}>{t("limits.remaining", { amount: formatCardPrice(remaining, currency) })}</Text>
          <Text style={styles.meta}>{resetsIn(resetsAt)}</Text>
        </View>
      </View>
    )
  }

  return (
    <ScreenScroll edges={["left", "right", "bottom"]} contentStyle={NARROW_COLUMN}>
      {!canSend && !sendChecking ? (
        <View style={styles.alert}>
          <Icon name="shield" size={24} color={colors.primaryText} />
          <View style={styles.alertBody}>
            <Text style={styles.alertTitle}>{t("limits.verifyToSendTitle", { defaultValue: "Verify to send money" })}</Text>
            <Text style={styles.meta}>{t("limits.verifyToSendBody", { defaultValue: "A one-time identity check is required before you can send." })}</Text>
          </View>
          <Button size="sm" fullWidth={false} label={t("limits.verifyToSendCta", { defaultValue: "Verify" })} onPress={() => router.push("/verification" as never)} />
        </View>
      ) : null}

      {sendChecking ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>{t("limits.verifyPending", { defaultValue: "We're checking your identity. You can send as soon as it's confirmed." })}</Text>
        </View>
      ) : null}

      {c ? (
        <>
          <View style={styles.plate}>
            {c.daily ? meter(t("limits.daily"), c.daily.amount, c.daily.remaining, c.daily.resetsAt, c.currency) : null}
            {meter(t("limits.monthly"), c.monthly_amount, c.remaining, c.resetsAt, c.currency)}
          </View>
          {c.min_per_transfer != null || c.max_per_transfer != null ? (
            <View style={[styles.plate, styles.perTransfer]}>
              <Text style={styles.label} accessibilityRole="header">{t("limits.perTransfer")}</Text>
              {[
                { name: t("limits.minimum"), value: c.min_per_transfer },
                { name: t("limits.maximum"), value: c.max_per_transfer },
              ].map((row) =>
                row.value == null ? null : (
                  <View key={row.name} style={styles.meterFoot}>
                    <Text style={styles.meta}>{row.name}</Text>
                    <Text style={styles.value}>{formatCardPrice(row.value, c.currency)}</Text>
                  </View>
                ),
              )}
            </View>
          ) : null}
          <Pressable
            accessibilityRole="link"
            style={styles.request}
            onPress={() => router.push({ pathname: "/support/new", params: { topic: "account", subject: t("limits.requestSubject") } } as never)}
          >
            <Text style={styles.requestText}>{t("limits.requestHigher")}</Text>
          </Pressable>
        </>
      ) : (
        <View style={styles.plate}>
          <Text style={styles.meta}>{t("limits.notSet", { defaultValue: "Your monthly send limit will show here when it's set." })}</Text>
        </View>
      )}
    </ScreenScroll>
  )
}

const styles = StyleSheet.create({
  alert: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 16, padding: 16, borderRadius: radius.card, backgroundColor: colors.primaryTint, borderWidth: 1, borderColor: colors.primaryBorder },
  alertBody: { flex: 1, minWidth: 0, gap: 2 },
  alertTitle: { fontSize: typeSize.body, fontWeight: "700", color: colors.text },
  skeleton: { margin: 16, height: 240, borderRadius: radius.card, backgroundColor: colors.paper },
  banner: { marginBottom: 12, padding: 12, borderRadius: radius.row, backgroundColor: colors.warningSurface },
  bannerText: { fontSize: typeSize.meta, fontWeight: "600", color: colors.warningText },
  value: { fontSize: typeSize.body, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  plate: { padding: 20, gap: 24, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  perTransfer: { marginTop: 12, gap: 12 },
  meter: { gap: 10 },
  meterFoot: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 8 },
  label: { fontSize: typeSize.body, fontWeight: "700", color: colors.text, fontVariant: ["tabular-nums"] },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.paper, overflow: "hidden" },
  fill: { height: 8, minWidth: 8, borderRadius: 4 },
  meta: { fontSize: typeSize.meta, color: colors.muted },
  request: { alignSelf: "flex-start", minHeight: 44, justifyContent: "center", marginTop: 8 },
  requestText: { fontSize: typeSize.body, fontWeight: "700", color: colors.primaryText },
})
