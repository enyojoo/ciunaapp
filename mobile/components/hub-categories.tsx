import { useMemo } from "react"
import { ScrollView, StyleSheet, Text, View } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { Icon, PressableScale } from "@/components/ui"
import { HIDDEN_WHEN_EMPTY, hubCategories, hubCategory, hubCategoryName, productMainCategory, type HubCategory, type HubLine } from "@/lib/hub-category"
import { usePlatformCategories } from "@/lib/platform-lists"
import type { HubProduct } from "@/lib/types"
import { colors, radius, shadow, type as typeSize } from "@/lib/theme"
import { useLargeText } from "@/lib/use-large-text"

export function hubCategoryPath(line: HubLine, id: string): string {
  return `/hub/${line}/c/${id}`
}

/** How many products sit in each category of the line. */
export function useHubCategoryCounts(products: HubProduct[], line: HubLine): Map<string, number> {
  const lists = usePlatformCategories()
  return useMemo(() => {
    const m = new Map<string, number>()
    for (const p of products) {
      const id = productMainCategory(p, line)
      m.set(id, (m.get(id) || 0) + 1)
    }
    return m
  }, [products, line, lists])
}

function visible(line: HubLine, counts: Map<string, number>): HubCategory[] {
  const list = hubCategories(line)
  // A category Office switched off stays reachable while products still sit in it.
  for (const [id, n] of counts) {
    const extra = n > 0 && !list.some((c) => c.id === id) ? hubCategory(line, id) : null
    if (extra) list.push(extra)
  }
  return list.filter((c) => !HIDDEN_WHEN_EMPTY[line].has(c.id) || (counts.get(c.id) || 0) > 0)
}

/**
 * The meal types (Food) or categories (Mart) as compact tiles in a two-column grid, so every category is visible at
 * once without sideways scrolling. Each opens that category across all stores.
 */
export function HubCategoryGrid({ line, counts }: { line: HubLine; counts: Map<string, number> }) {
  const { t, i18n } = useTranslation("app")
  const large = useLargeText()
  usePlatformCategories()
  const router = useRouter()
  return (
    <View style={styles.grid}>
      {visible(line, counts).map((c) => {
        const name = hubCategoryName(t, line, c.id, i18n.language)
        const n = counts.get(c.id) || 0
        const sub = n > 0 ? t("hub.cat.productCount", { count: n }) : t("experts.cat.soon", { defaultValue: "Coming soon" })
        return (
          <PressableScale key={c.id} prefetch={hubCategoryPath(line, c.id)} onPress={() => router.push(hubCategoryPath(line, c.id) as never)} haptics scaleTo={0.97} accessibilityRole="button" accessibilityLabel={`${name}. ${sub}`} style={[styles.tile, large && { width: "100%" }]}>
            <View style={[styles.tileIcon, { backgroundColor: c.bg }]}>
              <Icon name={c.icon} size={20} color={c.fg} />
            </View>
            <View style={styles.tileCopy}>
              <Text style={styles.tileName}>
                {name}
              </Text>
              <Text style={styles.tileCount}>
                {sub}
              </Text>
            </View>
          </PressableScale>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
  tile: { width: "48.6%", minHeight: 68, flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: radius.card, backgroundColor: colors.surface, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  tileIcon: { width: 40, height: 40, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  tileCopy: { flex: 1, minWidth: 0, gap: 2 },
  tileName: { fontSize: typeSize.meta, lineHeight: 18, fontWeight: "700", color: colors.text },
  tileCount: { fontSize: typeSize.caption, color: colors.muted },
})

/** Mart: categories as a single sideways row of round icons above the product grid (`cn-catrow`). */
export function HubCategoryRow({ line, counts }: { line: HubLine; counts: Map<string, number> }) {
  const { t, i18n } = useTranslation("app")
  usePlatformCategories()
  const router = useRouter()
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={rowStyles.row}>
      {visible(line, counts).map((c) => {
        const name = hubCategoryName(t, line, c.id, i18n.language)
        return (
          <PressableScale key={c.id} prefetch={hubCategoryPath(line, c.id)} onPress={() => router.push(hubCategoryPath(line, c.id) as never)} haptics scaleTo={0.96} accessibilityRole="button" accessibilityLabel={name} style={rowStyles.item}>
            <View style={[rowStyles.circle, { backgroundColor: c.bg }]}>
              <Icon name={c.icon} size={24} color={c.fg} />
            </View>
            <Text style={rowStyles.name}>
              {name}
            </Text>
          </PressableScale>
        )
      })}
    </ScrollView>
  )
}

const rowStyles = StyleSheet.create({
  row: { gap: 14, paddingVertical: 4 },
  item: { width: 76, alignItems: "flex-start", gap: 6 },
  // A white ring around the tinted circle, so it reads against the cream page.
  circle: { width: 60, height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: colors.surface, ...shadow({ opacity: 0.1, radius: 6, offsetY: 2, elevation: 2 }) },
  name: { fontSize: typeSize.caption, lineHeight: 15, fontWeight: "600", color: colors.text, textAlign: "left" },
})
