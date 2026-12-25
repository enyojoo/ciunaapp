import { useState, type ReactNode } from "react"
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from "react-native"
import * as Clipboard from "expo-clipboard"
import { useTranslation } from "react-i18next"
import { designColors } from "@ciuna/shared/design"
import { AppText } from "@/components/ui/app-text"
import { Button } from "@/components/ui/button"
import { HeroCard } from "@/components/ui/hero-card"
import { DesignIcon, Icon } from "@/components/ui/icon"
import { haptic } from "@/lib/haptics"
import { colors, radius, space } from "@/lib/theme"

/**
 * The shared anatomy of a transfer and an order (MobileActivity): a status hero with at most one action, the parties,
 * collapsed progress, a summary, and the reference last. These three pieces are the hero, the progress and the reference.
 */
export function DetailHero({
  eyebrow,
  title,
  big,
  sub,
  action,
}: {
  eyebrow: string
  /** A sentence-sized headline (orders). Leave out when `big` carries an amount. */
  title?: string
  /** A money amount, shown large (transfers). */
  big?: string
  sub?: string
  action?: { label: string; onPress: () => void }
}) {
  const { width } = useWindowDimensions()
  return (
    <HeroCard eyebrow={eyebrow}>
      {title ? <Text style={styles.heroTitle}>{title}</Text> : null}
      {/* A long amount on a small phone steps down a size instead of breaking mid-number. */}
      {big ? <Text style={[styles.heroBig, width < 360 && big.length > 10 && styles.heroBigSmall]}>{big}</Text> : null}
      {sub ? <Text style={styles.heroSub}>{sub}</Text> : null}
      {action ? (
        <View style={styles.heroAction}>
          <Button size="sm" variant="secondary" fullWidth={false} label={action.label} onPress={action.onPress} />
        </View>
      ) : null}
    </HeroCard>
  )
}

export type ProgressStep = { key: string; label: string; time?: string; note?: string; noteWarn?: boolean; state: "done" | "current" | "upcoming" | "stopped" | "failed" }

/** Progress, collapsed to where it is now. "Show all" opens every step. */
export function CollapsedProgress({ steps }: { steps: ProgressStep[] }) {
  const { t } = useTranslation("app")
  const [open, setOpen] = useState(false)
  if (steps.length === 0) return null
  let nowIdx = steps.findIndex((s) => s.state === "current" || s.state === "stopped" || s.state === "failed")
  if (nowIdx < 0) nowIdx = steps.length - 1
  const now = steps[nowIdx]!
  const shown = open ? steps : []
  return (
    <View style={styles.groupWrap}>
      <AppText variant="caption" tone="muted" style={styles.groupTitle} accessibilityRole="header">
        {t("detail.progress", { defaultValue: "Progress" }).toUpperCase()}
      </AppText>
      <View style={styles.card}>
        {open ? null : (
          // Collapsed (design card OrderTimeline): the steps side by side, with the current one named under them.
          <View style={styles.across}>
            <View style={styles.acrossRow} accessibilityRole="progressbar" accessibilityLabel={now.label} accessibilityValue={{ min: 1, max: steps.length, now: nowIdx + 1 }}>
              {steps.map((s, i) => (
                <View key={s.key} style={[styles.acrossStep, i === steps.length - 1 && styles.acrossLast]}>
                  <View style={[styles.dot, dotStyle(s.state)]}>{s.state === "done" ? <DesignIcon name="check" size={11} color={colors.onPrimary} strokeWidth={3} /> : null}</View>
                  {i < steps.length - 1 ? <View style={[styles.acrossLine, s.state === "done" && styles.lineDone]} /> : null}
                </View>
              ))}
            </View>
            <Text style={[styles.stepLabel, (now.state === "failed" || now.state === "stopped") && styles.bad]}>{now.label}</Text>
            {now.time ? <Text style={styles.muted}>{now.time}</Text> : null}
            {now.note ? <Text style={[styles.muted, now.noteWarn && styles.warn]}>{now.note}</Text> : null}
          </View>
        )}
        {shown.map((s, i) => (
          <View key={s.key} style={styles.stepRow}>
            <View style={styles.rail}>
              <View style={[styles.dot, dotStyle(s.state)]}>{s.state === "done" ? <DesignIcon name="check" size={11} color={colors.onPrimary} strokeWidth={3} /> : null}</View>
              {i < shown.length - 1 ? <View style={[styles.line, s.state === "done" && styles.lineDone]} /> : null}
            </View>
            <View style={styles.stepBody}>
              <Text style={[styles.stepLabel, s.state === "upcoming" && styles.muted, (s.state === "failed" || s.state === "stopped") && styles.bad]}>{s.label}</Text>
              {s.time ? <Text style={styles.muted}>{s.time}</Text> : null}
              {s.note ? <Text style={[styles.muted, s.noteWarn && styles.warn]}>{s.note}</Text> : null}
            </View>
          </View>
        ))}
        {steps.length > 1 ? (
          <Pressable onPress={() => setOpen((v) => !v)} accessibilityRole="button" style={styles.toggle}>
            <Text style={styles.toggleText}>{open ? t("detail.hideAll", { defaultValue: "Hide steps" }) : t("detail.showAll", { defaultValue: "Show all steps" })}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  )
}

function dotStyle(state: ProgressStep["state"]) {
  if (state === "done") return { backgroundColor: colors.success, borderColor: colors.success }
  if (state === "current") return { backgroundColor: colors.surface, borderColor: colors.primary }
  if (state === "failed" || state === "stopped") return { backgroundColor: colors.surface, borderColor: colors.danger }
  return { backgroundColor: colors.surface, borderColor: colors.cardEdge }
}

/** "Transaction ID  CT-58644  [copy]": the reference is last; the copy icon copies it and turns into a check. */
export function ReferenceLine({ value }: { kind?: string; value: string }) {
  const { t } = useTranslation("app")
  const [copied, setCopied] = useState(false)
  const label = t("detail.transactionId", { defaultValue: "Transaction ID" })
  return (
    <View style={styles.ref}>
      <AppText variant="meta" tone="muted">
        {label}
      </AppText>
      <AppText variant="meta" numeric selectable>
        {value}
      </AppText>
      <Pressable
        onPress={() => {
          void Clipboard.setStringAsync(value)
          haptic.success()
          setCopied(true)
          setTimeout(() => setCopied(false), 2000)
        }}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={copied ? t("transferDetail.copied", { defaultValue: "Copied" }) : t("detail.copyId", { defaultValue: "Copy transaction ID" })}
        style={styles.refCopy}
      >
        <Icon name={copied ? "check" : "copy"} size={16} color={copied ? colors.success : colors.muted} />
      </Pressable>
    </View>
  )
}

export function DetailStack({ children }: { children: ReactNode }) {
  return <View style={styles.stack}>{children}</View>
}

const styles = StyleSheet.create({
  across: { gap: 4, paddingBottom: 4 },
  acrossRow: { flexDirection: "row", alignItems: "center", marginBottom: 6 },
  acrossStep: { flex: 1, flexDirection: "row", alignItems: "center" },
  // Its own width: "flex: 0" collapses to nothing on web and pushed the last dot out of the card.
  acrossLast: { flexGrow: 0, flexShrink: 0, flexBasis: "auto" },
  acrossLine: { flex: 1, height: 2, backgroundColor: colors.cardEdge },
  heroTitle: { fontSize: 26, lineHeight: 32, fontWeight: "700", color: designColors.onHero },
  heroBig: { fontSize: 34, lineHeight: 40, fontWeight: "700", color: designColors.onHero, fontVariant: ["tabular-nums"] },
  heroBigSmall: { fontSize: 28, lineHeight: 34 },
  heroSub: { fontSize: 14, lineHeight: 20, color: designColors.onHeroMuted, marginTop: 6 },
  heroAction: { marginTop: 16, alignItems: "flex-start" },
  groupWrap: { gap: 8 },
  groupTitle: { paddingHorizontal: 4, letterSpacing: 0.5 },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: space.lg, gap: 0 },
  stepRow: { flexDirection: "row", gap: 12, minHeight: 44 },
  rail: { width: 18, alignItems: "center" },
  dot: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  line: { flex: 1, width: 2, backgroundColor: colors.cardEdge, marginVertical: 2 },
  lineDone: { backgroundColor: colors.success },
  stepBody: { flex: 1, paddingBottom: 12, gap: 2 },
  stepLabel: { fontSize: 16, fontWeight: "600", color: colors.text },
  muted: { fontSize: 13, color: colors.muted },
  bad: { color: colors.dangerText },
  warn: { color: colors.warningText },
  toggle: { paddingTop: 4, minHeight: 36, justifyContent: "center" },
  toggleText: { fontSize: 14, fontWeight: "600", color: colors.primaryText },
  ref: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingVertical: 8, minHeight: 36 },
  refCopy: { width: 28, height: 28, alignItems: "center", justifyContent: "center" },
  stack: { gap: 16 },
})
