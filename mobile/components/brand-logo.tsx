import { designColors } from "@ciuna/shared/design"
import { View } from "react-native"
import { SvgXml } from "react-native-svg"
import { CIUNA_LOGO_SVG } from "./ciuna-logo-svg"

const MARK = `<svg viewBox="0 0 1074 1121" xmlns="http://www.w3.org/2000/svg">${[[256, 302.5], [818, 302.5], [256, 864.5], [818, 864.5]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="256" fill="${designColors.brandPrimary}"/>`).join("")}</svg>`

/**
 * The bundled Ciuna logo (no network): the full logo, or `mark` for the four circles alone. `onDark` turns it white for
 * the hero and photography.
 */
export function BrandLogo({ height = 28, mark, onDark }: { height?: number; mark?: boolean; onDark?: boolean }) {
  const width = Math.round(height * (mark ? 1074 / 1121 : 4217 / 1167))
  const source = mark ? MARK : CIUNA_LOGO_SVG
  // The wordmark has its own ink fill and the circles the brand orange; on dark surfaces both become white.
  const xml = onDark ? source.replace(/fill="(?!none)[^"]*"/g, `fill="${designColors.primaryForeground}"`) : source
  return (
    <View style={{ height, width }} accessibilityRole="image" accessibilityLabel="Ciuna">
      <SvgXml xml={xml} width={width} height={height} />
    </View>
  )
}
