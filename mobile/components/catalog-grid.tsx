import { createContext, useContext, useState, type ReactNode } from "react"
import { StyleSheet, View, type StyleProp, type ViewStyle } from "react-native"
import { GRID_GAP, gridColumnsForWidth } from "@/lib/layout-metrics"
import { useLargeText } from "@/lib/use-large-text"

const CellWidthContext = createContext<number | `${number}%` | undefined>(undefined)

/** The card width a surrounding `CatalogGrid` asks for. Undefined outside a grid, where cards size themselves. */
export function useGridCellWidth(): number | `${number}%` | undefined {
  return useContext(CellWidthContext)
}

/**
 * Store, product and expert card grid. Columns follow the width the grid really has (not the window), so a grid beside
 * the cart panel or inside a sidebar gets the right count, on web and on tablets. Two-column phone grids keep the
 * cards' own percentage widths.
 */
export function CatalogGrid({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const [width, setWidth] = useState(0)
  const large = useLargeText()
  const columns = gridColumnsForWidth(width)
  const cell = columns > 2 ? Math.floor((width - GRID_GAP * (columns - 1)) / columns) : undefined
  // A grid that measured narrow keeps two cards a row, even in a wide window (a store page beside the cart panel).
  const value = cell ?? (width > 0 ? (large ? "100%" : "48.5%") : undefined)
  return (
    <View style={[styles.grid, style, cell ? styles.wide : null]} onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))}>
      <CellWidthContext.Provider value={value}>{children}</CellWidthContext.Provider>
    </View>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  wide: { justifyContent: "flex-start", columnGap: GRID_GAP },
})
