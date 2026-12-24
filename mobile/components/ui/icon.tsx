import { Platform, type ColorValue } from "react-native"
import Svg, { Path } from "react-native-svg"
import { SymbolView, type SFSymbol } from "expo-symbols"
import { DESIGN_ICON_PATHS, type DesignIconName } from "./design-icon-paths"
import { DESIGN_NAME, ICONS, type IconName } from "./icon-registry"

const SF: Record<IconName, { sf: SFSymbol; sfFilled?: SFSymbol }> = {
  home: { sf: "house", sfFilled: "house.fill" },
  activity: { sf: "clock.arrow.circlepath" },
  inbox: { sf: "tray", sfFilled: "tray.fill" },
  account: { sf: "person", sfFilled: "person.fill" },
  search: { sf: "magnifyingglass" },
  gift: { sf: "gift", sfFilled: "gift.fill" },
  heart: { sf: "heart", sfFilled: "heart.fill" },
  cart: { sf: "cart", sfFilled: "cart.fill" },
  share: { sf: "square.and.arrow.up" },
  chevronRight: { sf: "chevron.right" },
  chevronLeft: { sf: "chevron.left" },
  back: { sf: "chevron.left" },
  plus: { sf: "plus" },
  minus: { sf: "minus" },
  check: { sf: "checkmark" },
  close: { sf: "xmark" },
  trash: { sf: "trash", sfFilled: "trash.fill" },
  copy: { sf: "doc.on.doc" },
  edit: { sf: "pencil", sfFilled: "pencil" },
  bell: { sf: "bell", sfFilled: "bell.fill" },
  lock: { sf: "lock", sfFilled: "lock.fill" },
  shield: { sf: "checkmark.shield", sfFilled: "checkmark.shield.fill" },
  globe: { sf: "globe" },
  help: { sf: "questionmark.circle" },
  bank: { sf: "building.columns" },
  clock: { sf: "clock" },
  send: { sf: "paperplane", sfFilled: "paperplane.fill" },
  food: { sf: "fork.knife" },
  mart: { sf: "basket", sfFilled: "basket.fill" },
  experts: { sf: "graduationcap", sfFilled: "graduationcap.fill" },
  gauge: { sf: "gauge.with.dots.needle.50percent" },
  document: { sf: "doc.text" },
  logout: { sf: "rectangle.portrait.and.arrow.right" },
  verified: { sf: "checkmark.seal.fill" },
  briefcase: { sf: "briefcase", sfFilled: "briefcase.fill" },
  scissors: { sf: "scissors" },
  laptop: { sf: "laptopcomputer" },
  translate: { sf: "character.bubble", sfFilled: "character.bubble.fill" },
  sparkles: { sf: "sparkles" },
  walk: { sf: "figure.walk" },
  soup: { sf: "cup.and.heat.waves" },
  flame: { sf: "flame", sfFilled: "flame.fill" },
  pastry: { sf: "takeoutbag.and.cup.and.straw" },
  sunrise: { sf: "sunrise" },
  drink: { sf: "cup.and.saucer" },
  grain: { sf: "bag" },
  sauce: { sf: "drop" },
  sweets: { sf: "birthday.cake" },
  frozen: { sf: "snowflake" },
  phone: { sf: "iphone" },
  down: { sf: "chevron.down" },
  pin: { sf: "mappin" },
  external: { sf: "arrow.up.right.square" },
  camera: { sf: "camera" },
  users: { sf: "person.2" },
  shieldAlert: { sf: "exclamationmark.shield" },
  bag: { sf: "bag" },
  calendar: { sf: "calendar" },
  star: { sf: "star" },
  fileCheck: { sf: "doc.badge.ellipsis" },
  wallet: { sf: "wallet.pass" },
  arrowIn: { sf: "arrow.down.left" },
  arrowOut: { sf: "arrow.up.right" },
  idCard: { sf: "person.text.rectangle" },
  chat: { sf: "message" },
  info: { sf: "info.circle" },
  video: { sf: "video" },
  offline: { sf: "wifi.slash" },
  upload: { sf: "square.and.arrow.up" },
  alert: { sf: "exclamationmark.circle" },
  card: { sf: "creditcard" },
  bellOff: { sf: "bell.slash" },
  eye: { sf: "eye" },
  eyeOff: { sf: "eye.slash" },
  backspace: { sf: "delete.left" },
  face: { sf: "faceid" },
  filter: { sf: "slider.horizontal.3" },
  payout: { sf: "dollarsign.circle" },
}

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
  const lucide = <Fallback size={size} color={color as string} strokeWidth={strokeWidth ?? 2} fill={filled && (name === "heart" || name === "star") ? (color as string) : "none"} />
  if (Platform.OS !== "ios") return lucide
  const entry = SF[name]
  return (
    <SymbolView
      name={filled && entry.sfFilled ? entry.sfFilled : entry.sf}
      size={size}
      tintColor={color}
      weight="medium"
      resizeMode="scaleAspectFit"
      style={{ width: size, height: size }}
      fallback={lucide}
    />
  )
}

/** An icon straight from the design set by its design name (for names the app does not use elsewhere, such as `truck`). */
export function DesignIcon({ name, size = 24, color, strokeWidth = 1.75 }: { name: DesignIconName; size?: number; color: ColorValue; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d={DESIGN_ICON_PATHS[name]} stroke={color as string} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  )
}
