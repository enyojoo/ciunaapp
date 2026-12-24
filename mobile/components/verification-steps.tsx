import { Image, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { IconWell, ListGroup, ListRow } from "@/components/ui/list-row"
import { PrimaryButton } from "@/components/primary-button"
import { isImageMime } from "@/lib/kyc-document-file"
import type { KycPickedDocument } from "@/lib/kyc-document-file"
import { colors, radius, type as typeSize } from "@/lib/theme"

export const VERIFY_STEPS = ["document", "photo", "review"] as const

/** Three bars and "Step 2 of 3 · Photo", so the person knows how much is left (design card MobileVerify). */
export function VerificationProgress({ step }: { step: number }) {
  const { t } = useTranslation("app")
  const label = `${t("verification.stepOf", { n: step + 1, total: VERIFY_STEPS.length, defaultValue: "Step {{n}} of {{total}}" })} · ${t(`verification.step_${VERIFY_STEPS[step]}`)}`
  return (
    <View style={styles.progress} accessibilityRole="progressbar" accessibilityLabel={label}>
      <View style={styles.bars}>
        {VERIFY_STEPS.map((id, i) => (
          <View key={id} style={[styles.bar, i <= step && styles.barOn]} />
        ))}
      </View>
      <Text style={styles.label}>{label}</Text>
    </View>
  )
}

/** The photo and the answers, to check once before sending. */
export function VerificationReview({ rows, file }: { rows: { title: string; value: string }[]; file: KycPickedDocument }) {
  const { t } = useTranslation("app")
  return (
    <View style={styles.review}>
      {isImageMime(file.type) ? (
        <Image source={{ uri: file.uri }} style={styles.photo} resizeMode="contain" accessibilityLabel={t("verification.step_photo")} />
      ) : null}
      <ListGroup>
        {rows.map((r) => (
          <ListRow key={r.title} title={r.title} subtitle={r.value} wrap chevron={false} />
        ))}
        {isImageMime(file.type) ? null : (
          <ListRow leading={<IconWell><Icon name="fileCheck" size={18} color={colors.neutralText} /></IconWell>} title={file.name} wrap chevron={false} />
        )}
      </ListGroup>
      <Text style={styles.hint}>{t("verification.reviewHint", { defaultValue: "Check that every corner is visible and the text is readable." })}</Text>
    </View>
  )
}

/** Continue (or Submit on the last step) with a quiet Back under it. */
export function VerificationNav({ step, submitLabel, canContinue, busy, onStep, onSubmit }: { step: number; submitLabel: string; canContinue: boolean; busy: boolean; onStep: (next: number) => void; onSubmit: () => void }) {
  const { t } = useTranslation("app")
  const last = step === VERIFY_STEPS.length - 1
  return (
    <View style={styles.nav}>
      <PrimaryButton
        label={last ? submitLabel : t("verification.continue", { defaultValue: "Continue" })}
        busy={busy}
        disabled={!canContinue}
        onPress={() => (last ? onSubmit() : onStep(step + 1))}
      />
      {step > 0 ? <Button variant="secondary" label={t("common.back", { defaultValue: "Back" })} onPress={() => onStep(step - 1)} /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  progress: { gap: 8, marginBottom: 20 },
  bars: { flexDirection: "row", gap: 6 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: colors.border },
  barOn: { backgroundColor: colors.primary },
  label: { fontSize: typeSize.meta, fontWeight: "600", color: colors.muted },
  review: { gap: 14 },
  photo: { width: "100%", aspectRatio: 4 / 3, borderRadius: radius.card, backgroundColor: colors.surface },
  hint: { fontSize: typeSize.meta, color: colors.muted },
  nav: { marginTop: 28, gap: 10 },
})
