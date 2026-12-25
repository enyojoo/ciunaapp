import { Fragment } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import type { OptionSelection, ProductOptionGroup } from "@ciuna/shared"
import { DesignIcon } from "@/components/ui/icon"
import { haptic } from "@/lib/haptics"
import { formatMoney } from "@/lib/money"
import { toggleChoice } from "@/lib/product-options"
import { colors, radius, space, type as typeSize } from "@/lib/theme"

/** Size, extras and so on: one white block per group, a radio for a single choice and a checkbox for several. */
export function ProductOptionsPicker({
  groups,
  value,
  onChange,
  currency,
  missing = [],
}: {
  groups: ProductOptionGroup[]
  value: OptionSelection[]
  onChange: (next: OptionSelection[]) => void
  currency: string
  /** Required groups to point out after the person tried to add without choosing. */
  missing?: string[]
}) {
  const { t } = useTranslation("app")
  return (
    <View style={styles.wrap}>
      {groups.map((g) => {
        const picked = value.find((s) => s.groupId === g.id)?.choiceIds || []
        const single = g.max === 1
        const rule = [g.required ? t("options.required") : t("options.optional"), single ? t("options.chooseOne") : t("options.chooseUpTo", { count: g.max })].join(" · ")
        const full = !single && picked.length >= g.max
        return (
          <View key={g.id} style={styles.group}>
            <View style={styles.head}>
              <Text style={styles.name} accessibilityRole="header">
                {g.name}
              </Text>
              <Text style={[styles.rule, missing.includes(g.id) && styles.ruleMissing]}>{missing.includes(g.id) ? t("options.pickOne", { name: g.name }) : rule}</Text>
            </View>
            <View style={styles.card} accessibilityRole={single ? "radiogroup" : undefined}>
              {g.choices.map((c, i) => {
                const on = picked.includes(c.id)
                const off = c.available === false || (full && !on)
                const delta = Number(c.priceDelta) || 0
                const price = delta ? `${delta > 0 ? "+" : "−"}${formatMoney(Math.abs(delta), currency)}` : ""
                const note = c.available === false ? t("options.unavailable") : price
                return (
                  <Fragment key={c.id}>
                    {i > 0 ? <View style={styles.divider} /> : null}
                    <Pressable
                      onPress={() => {
                        haptic.selection()
                        onChange(toggleChoice(g, value, c.id))
                      }}
                      disabled={off}
                      accessibilityRole={single ? "radio" : "checkbox"}
                      accessibilityState={{ checked: on, disabled: off }}
                      accessibilityLabel={[c.name, note].filter(Boolean).join(", ")}
                      style={[styles.row, off && styles.rowOff]}
                    >
                      <View style={[styles.mark, single && styles.markRound, on && styles.markOn]}>
                        {on ? <DesignIcon name="check" size={13} color={colors.onSelected} strokeWidth={3} /> : null}
                      </View>
                      <Text style={styles.choice}>{c.name}</Text>
                      {note ? <Text style={styles.price}>{note}</Text> : null}
                    </Pressable>
                  </Fragment>
                )
              })}
            </View>
          </View>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: space.lg, marginTop: space.sm, marginBottom: space.lg },
  group: { gap: space.sm },
  head: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", justifyContent: "space-between", gap: space.sm },
  name: { fontSize: typeSize.headline, fontWeight: "600", color: colors.text, flexShrink: 1 },
  rule: { fontSize: typeSize.meta, color: colors.muted },
  ruleMissing: { color: colors.dangerText, fontWeight: "600" },
  card: { backgroundColor: colors.surface, borderRadius: radius.card, overflow: "hidden" },
  divider: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border, marginLeft: space.lg },
  // alignContent keeps a single line in the middle: a wrapping row otherwise starts at the top on iPhone and Android.
  row: { minHeight: space.tap + 4, flexDirection: "row", flexWrap: "wrap", alignItems: "center", alignContent: "center", gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm },
  rowOff: { opacity: 0.45 },
  mark: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, borderColor: colors.inputEdge, alignItems: "center", justifyContent: "center" },
  markRound: { borderRadius: 11 },
  markOn: { backgroundColor: colors.selected, borderColor: colors.selected },
  choice: { flex: 1, minWidth: 120, fontSize: typeSize.body, color: colors.text },
  price: { fontSize: typeSize.meta, color: colors.muted, fontVariant: ["tabular-nums"] },
})
