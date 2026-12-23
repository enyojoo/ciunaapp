import { createContext, useContext, type ReactNode } from "react"
import { StyleSheet, View } from "react-native"
import { HubCartView } from "@/components/hub-cart-view"
import { CART_PANEL_WIDTH, CART_PANEL_WIDTH_NARROW, CONTENT_MAX_WIDTH_DESKTOP } from "@/lib/layout-metrics"
import { useOptionalResponsiveLayout } from "@/lib/responsive-layout"
import { colors, radius } from "@/lib/theme"

const CartPanelContext = createContext(false)

/** True inside a store page whose cart is already on screen, so the floating bar and the header button are not needed. */
export function useCartPanelShown(): boolean {
  return useContext(CartPanelContext)
}

/**
 * A Food or Mart store page. On desktop web the cart sits beside it as a persistent panel; everywhere else the page is
 * returned as it is and the floating cart bar leads to the cart sheet.
 */
export function StoreLayout({ line, children }: { line: string; children: ReactNode }) {
  const layout = useOptionalResponsiveLayout()
  const panel = Boolean(layout?.showSidebarShell && layout.mode === "desktop") && (line === "food" || line === "mart")
  if (!panel) return <View style={styles.page}>{children}</View>
  return (
    <CartPanelContext.Provider value>
      <View style={styles.row}>
        <View style={styles.main}>{children}</View>
        <View style={[styles.panel, { width: (layout?.width ?? 0) >= 1280 ? CART_PANEL_WIDTH : CART_PANEL_WIDTH_NARROW }]}>
          <HubCartView line={line as "food" | "mart"} panel />
        </View>
      </View>
    </CartPanelContext.Provider>
  )
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  row: { flex: 1, flexDirection: "row", gap: 16, width: "100%", maxWidth: CONTENT_MAX_WIDTH_DESKTOP, alignSelf: "center" },
  main: { flex: 1, minWidth: 0 },
  panel: { marginTop: 16, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, overflow: "hidden", backgroundColor: colors.surface },
})
