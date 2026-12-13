import { Platform, type ColorValue } from "react-native"
import Svg, { Path } from "react-native-svg"
import { DESIGN_ICON_PATHS, type DesignIconName } from "./design-icon-paths"
import { SymbolView, type SFSymbol } from "expo-symbols"
import {
  ArrowLeft, BadgeCheck, Inbox, Bell, Briefcase, Candy, Cookie, CupSoda, Droplets, Flame, Footprints, Smartphone, Snowflake, Soup, Sunrise, Wheat, ChevronLeft, Check, Copy, ChevronRight, Clock, CircleHelp, FileText, Gauge, Gift, Globe, GraduationCap, Heart, History, House,
  Landmark, Languages, Laptop, Lock, LogOut, Minus, Pencil, Plus, Scissors, Search, Send, Share2, Sparkles, ShieldCheck, ShoppingBasket, ShoppingCart, Trash2, User, UtensilsCrossed, X,
  type LucideIcon,
} from "lucide-react-native"

type Entry = { sf: SFSymbol; sfFilled?: SFSymbol; lucide: LucideIcon }

/** One icon vocabulary. SF Symbols on iOS, Lucide on Android and web. Add names here, never import a glyph in a screen. */
const ICONS = {
  home: { sf: "house", sfFilled: "house.fill", lucide: House },
  activity: { sf: "clock.arrow.circlepath", lucide: History },
  inbox: { sf: "tray", sfFilled: "tray.fill", lucide: Inbox },
  account: { sf: "person", sfFilled: "person.fill", lucide: User },
  search: { sf: "magnifyingglass", lucide: Search },
  gift: { sf: "gift", sfFilled: "gift.fill", lucide: Gift },
  heart: { sf: "heart", sfFilled: "heart.fill", lucide: Heart },
  cart: { sf: "cart", sfFilled: "cart.fill", lucide: ShoppingCart },
  share: { sf: "square.and.arrow.up", lucide: Share2 },
  chevronRight: { sf: "chevron.right", lucide: ChevronRight },
  chevronLeft: { sf: "chevron.left", lucide: ChevronLeft },
  /** Back in a nav bar: chevron on iOS, Material arrow on Android and web. */
  back: { sf: "chevron.left", lucide: ArrowLeft },
  plus: { sf: "plus", lucide: Plus },
  minus: { sf: "minus", lucide: Minus },
  check: { sf: "checkmark", lucide: Check },
  close: { sf: "xmark", lucide: X },
  trash: { sf: "trash", sfFilled: "trash.fill", lucide: Trash2 },
  copy: { sf: "doc.on.doc", lucide: Copy },
  edit: { sf: "pencil", sfFilled: "pencil", lucide: Pencil },
  bell: { sf: "bell", sfFilled: "bell.fill", lucide: Bell },
  lock: { sf: "lock", sfFilled: "lock.fill", lucide: Lock },
  shield: { sf: "checkmark.shield", sfFilled: "checkmark.shield.fill", lucide: ShieldCheck },
  globe: { sf: "globe", lucide: Globe },
  help: { sf: "questionmark.circle", lucide: CircleHelp },
  bank: { sf: "building.columns", lucide: Landmark },
  clock: { sf: "clock", lucide: Clock },
  send: { sf: "paperplane", sfFilled: "paperplane.fill", lucide: Send },
  food: { sf: "fork.knife", lucide: UtensilsCrossed },
  mart: { sf: "basket", sfFilled: "basket.fill", lucide: ShoppingBasket },
  experts: { sf: "graduationcap", sfFilled: "graduationcap.fill", lucide: GraduationCap },
  gauge: { sf: "gauge.with.dots.needle.50percent", lucide: Gauge },
  document: { sf: "doc.text", lucide: FileText },
  logout: { sf: "rectangle.portrait.and.arrow.right", lucide: LogOut },
  verified: { sf: "checkmark.seal.fill", lucide: BadgeCheck },
  briefcase: { sf: "briefcase", sfFilled: "briefcase.fill", lucide: Briefcase },
  scissors: { sf: "scissors", lucide: Scissors },
  laptop: { sf: "laptopcomputer", lucide: Laptop },
  translate: { sf: "character.bubble", sfFilled: "character.bubble.fill", lucide: Languages },
  sparkles: { sf: "sparkles", lucide: Sparkles },
  /** Someone on the move (errands). Lucide has no walking figure, so Android and web show footprints. */
  walk: { sf: "figure.walk", lucide: Footprints },
  // Food meal types and Mart aisles.
  soup: { sf: "cup.and.heat.waves", lucide: Soup },
  flame: { sf: "flame", sfFilled: "flame.fill", lucide: Flame },
  pastry: { sf: "takeoutbag.and.cup.and.straw", lucide: Cookie },
  sunrise: { sf: "sunrise", lucide: Sunrise },
  drink: { sf: "cup.and.saucer", lucide: CupSoda },
  grain: { sf: "bag", lucide: Wheat },
  sauce: { sf: "drop", lucide: Droplets },
  sweets: { sf: "birthday.cake", lucide: Candy },
  frozen: { sf: "snowflake", lucide: Snowflake },
  phone: { sf: "iphone", lucide: Smartphone },
} as const satisfies Record<string, Entry>

export type IconName = keyof typeof ICONS

/**
 * App icon names that exist in the design system's own icon set. These draw the design's paths (24px grid, 1.75 stroke,
 * round caps) on every platform, so an icon looks the same on iOS, Android and web. Names not listed fall back to
 * SF Symbols / Lucide until the design adds them.
 */
const DESIGN_NAME: Partial<Record<IconName, DesignIconName>> = {
  home: "home", activity: "activity", inbox: "inbox", account: "user", search: "search", gift: "gift", heart: "heart",
  cart: "cart", chevronRight: "chevron", chevronLeft: "back", back: "back", plus: "plus", minus: "minus", check: "check",
  close: "x", bell: "bell", lock: "lock", shield: "shield", globe: "globe", help: "info", bank: "store", clock: "clock",
  send: "send", food: "food", mart: "bag", experts: "expert", document: "receipt", verified: "verified",
}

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
    const fill = filled && name === "heart" ? (color as string) : "none"
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path d={DESIGN_ICON_PATHS[designName]} fill={fill} stroke={color as string} strokeWidth={strokeWidth ?? 1.75} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    )
  }
  const entry: Entry = ICONS[name]
  const Fallback = entry.lucide
  const lucide = <Fallback size={size} color={color as string} strokeWidth={strokeWidth ?? 2} fill={filled && name === "heart" ? (color as string) : "none"} />
  if (Platform.OS !== "ios") return lucide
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
