import { useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { Icon, type IconName } from "@/components/ui/icon"
import { PressableScale } from "@/components/ui/pressable-scale"
import { colors, radius, type as typeSize } from "@/lib/theme"

export type AboutFact = { icon: IconName; label: string; lines: string[] }

/**
 * What a store or an expert says about itself: their own words, then facts that each say what they are. Facts with no
 * lines are left out. `more` holds the ones that matter later (pickup hours, notes) behind one row, so a store's
 * products are not pushed down the page; a single one is simply shown.
 */
export function AboutCard({ bio, facts, more = [], moreLabel }: { bio?: string; facts: AboutFact[]; more?: AboutFact[]; moreLabel?: string }) {
  const [open, setOpen] = useState(false)
  const has = (f: AboutFact) => f.lines.length > 0
  const later = more.filter(has)
  const folded = later.length > 1 && Boolean(moreLabel)
  const shown = [...facts.filter(has), ...(folded && !open ? [] : later)]
  if (!bio && shown.length === 0 && !folded) return null
  const row = (f: AboutFact, rule: boolean) => (
    <View key={f.label} style={[styles.fact, rule && styles.rule]}>
      <Icon name={f.icon} size={20} color={colors.muted} strokeWidth={1.8} />
      <View style={styles.text}>
        <Text style={styles.label}>{f.label}</Text>
        {f.lines.map((l, n) => (
          <Text key={n} style={styles.value}>{l}</Text>
        ))}
      </View>
    </View>
  )
  return (
    <View style={styles.card}>
      {bio ? <Text style={styles.bio}>{bio}</Text> : null}
      {shown.map((f, i) => row(f, Boolean(bio) || i > 0))}
      {folded ? (
        <PressableScale onPress={() => setOpen((o) => !o)} scaleTo={0.99} accessibilityRole="button" accessibilityLabel={moreLabel} accessibilityState={{ expanded: open }} style={[styles.more, (Boolean(bio) || shown.length > 0) && styles.rule]}>
          <Text style={styles.moreText}>{moreLabel}</Text>
          <View style={open ? styles.up : styles.down}>
            <Icon name="chevronRight" size={18} color={colors.muted} strokeWidth={2} />
          </View>
        </PressableScale>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  card: { marginBottom: 24, paddingHorizontal: 16, borderRadius: radius.card, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border, backgroundColor: colors.surface },
  bio: { paddingVertical: 16, fontSize: typeSize.body, lineHeight: 22, color: colors.text },
  fact: { flexDirection: "row", gap: 12, paddingVertical: 14 },
  rule: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  text: { flex: 1, minWidth: 0, gap: 2 },
  label: { fontSize: typeSize.meta, color: colors.muted },
  value: { fontSize: typeSize.body, lineHeight: 22, fontWeight: "500", color: colors.text },
  more: { minHeight: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  moreText: { flexShrink: 1, fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  down: { transform: [{ rotate: "90deg" }] },
  up: { transform: [{ rotate: "-90deg" }] },
})
