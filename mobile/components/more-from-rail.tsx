import { SectionHeader } from "@/components/ui/section-header"
import { type ReactNode } from "react"
import { ScrollView, StyleSheet, View } from "react-native"
import { colors, type as typeSize } from "@/lib/theme"

/** Width of one card in the rail, the same for products and services. */
export const RAIL_CARD_WIDTH = 152
/** `ScreenScroll`'s side padding: the rail breaks out of it to run edge to edge, then puts it back inside so cards line up with the page. */
const PAGE_INSET = 24

/**
 * "More from <store or expert>" on a product or service page: one heading and one sideways row of the same cards the catalogue
 * uses (`ProductCard`, `ExpertServiceCard`), so Food, Mart and Experts pages end the same way.
 */
export function MoreFromRail({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <View style={styles.wrap}>
      <SectionHeader title={heading} style={styles.heading} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {children}
      </ScrollView>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { marginTop: 32, marginHorizontal: -PAGE_INSET },
  heading: { paddingHorizontal: PAGE_INSET },
  row: { gap: 12, paddingHorizontal: PAGE_INSET },
})
