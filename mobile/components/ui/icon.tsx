import type { ColorValue } from "react-native"
import Svg, { Path } from "react-native-svg"
import { DESIGN_ICON_PATHS, type DesignIconName } from "./design-icon-paths"
import { DESIGN_NAME, ICONS, type IconName } from "./icon-registry"

export type { IconName }

export function Icon({
  name,
  size = 22,
  color,
  filled,
  strokeWidth,
}: {
  name: IconName
  size?: number
  color: ColorValue
  /** Filled variant where one exists (active tab, saved heart). */
  filled?: boolean
  strokeWidth?: number
}) {
  const designName = DESIGN_NAME[name]
  if (designName) {
    const fill = filled && (name === "heart" || name === "star") ? (color as string) : "none"
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path d={DESIGN_ICON_PATHS[designName]} fill={fill} stroke={color as string} strokeWidth={strokeWidth ?? 1.75} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    )
  }
  const Fallback = ICONS[name].lucide
  return <Fallback size={size} color={color as string} strokeWidth={strokeWidth ?? 2} fill={filled && (name === "heart" || name === "star") ? (color as string) : "none"} />
}

/** An icon straight from the design set by its design name (for names the app does not use elsewhere, such as `truck`). */
export function DesignIcon({ name, size = 24, color, strokeWidth = 1.75 }: { name: DesignIconName; size?: number; color: ColorValue; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={DESIGN_ICON_PATHS[name]} stroke={color as string} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}
