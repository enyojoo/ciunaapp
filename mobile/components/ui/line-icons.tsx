import Svg, { Path } from "react-native-svg"
import type { LucideIcon, LucideProps } from "lucide-react-native"
import { DESIGN_ICON_PATHS, type DesignIconName } from "./design-icon-paths"

/**
 * The design set under the names screens already use, so a screen never mixes two icon styles. Icons the design does
 * not draw come from Lucide. Import icons from here, not from lucide-react-native.
 */
function design(name: DesignIconName): LucideIcon {
  function LineIcon({ size = 24, color = "currentColor", strokeWidth = 1.75, fill = "none", style }: LucideProps) {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" style={style}>
        <Path d={DESIGN_ICON_PATHS[name]} fill={fill} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    )
  }
  return LineIcon as unknown as LucideIcon
}

export const Search = design("search")
export const MapPin = design("pin")
export const Clock = design("clock")
export const Send = design("send")
export const Camera = design("camera")
export const Star = design("star")
export const Heart = design("heart")
export const ShoppingCart = design("cart")
export const Check = design("check")
export const X = design("x")
export const Truck = design("truck")
export const Store = design("store")
export const Info = design("info")
export const Copy = design("copy")
export const CreditCard = design("card")
export const Package = design("box")

export {
  AlertCircle, AlertTriangle, ArrowRight, ArrowUp, Ban, CheckCircle2, CircleCheck, CircleX, Delete, FileText, Image,
  RefreshCw, Trash2, TriangleAlert, Undo2, Video, XCircle, SlidersHorizontal,
} from "lucide-react-native"
export type { LucideIcon } from "lucide-react-native"
