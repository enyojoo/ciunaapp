import { Platform, StyleSheet, type TextStyle, type ViewStyle } from "react-native"
import { designColors, designMotion, designRadius, designSpace, designType } from "@ciuna/shared/design"
import { onestFor } from "@/lib/fonts"

function hexToRgba(hex: string, opacity: number): string {
  const h = hex.replace("#", "")
  const n = h.length === 3 ? h.split("").map((c) => c + c).join("") : h
  const r = Number.parseInt(n.slice(0, 2), 16)
  const g = Number.parseInt(n.slice(2, 4), 16)
  const b = Number.parseInt(n.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${opacity})`
}

/** Native `shadow*` / `elevation`; web `boxShadow` (RN Web deprecates `shadow*`). */
export function shadow(opts: {
  color?: string
  opacity: number
  radius: number
  offsetY: number
  offsetX?: number
  elevation: number
}): ViewStyle {
  const color = opts.color ?? "#0F172A"
  const offsetX = opts.offsetX ?? 0
  if (Platform.OS === "web") {
    return {
      boxShadow: `${offsetX}px ${opts.offsetY}px ${opts.radius}px ${hexToRgba(color, opts.opacity)}`,
    } as ViewStyle
  }
  return {
    shadowColor: color,
    shadowOpacity: opts.opacity,
    shadowRadius: opts.radius,
    shadowOffset: { width: offsetX, height: opts.offsetY },
    elevation: opts.elevation,
  }
}

export const shadowNone: ViewStyle =
  Platform.OS === "web" ? ({ boxShadow: "none" } as ViewStyle) : { shadowOpacity: 0, elevation: 0 }

/** Native canvas tokens. Web stays Geist + oklch(0.99); Expo uses paper + system type. */
export const colors = {
  /** Fill for controls (burnt orange, white label 4.56:1). The logo orange is `brand`. */
  primary: designColors.primary,
  brand: designColors.brandPrimary,
  /** Label colour on any primary fill: white. */
  onPrimary: designColors.primaryForeground,
  primaryHover: designColors.primaryHover,
  /** Orange as text/link on paper or white (5.2:1). */
  primaryText: designColors.primaryText,
  primaryDeep: designColors.primaryText,
  primaryTint: designColors.primaryTint,
  primaryBorder: designColors.primaryBorder,
  /** Fill for the selected chip, segment or filter (ink). Orange is kept for the one primary action. */
  selected: designColors.selected,
  onSelected: designColors.onSelected,
  paper: designColors.paper,
  surface: designColors.surface,
  text: designColors.ink,
  muted: designColors.muted,
  subtle: designColors.subtle,
  border: designColors.hairline,
  inputEdge: designColors.inputEdge,
  danger: designColors.destructive,
  dangerText: designColors.destructiveText,
  dangerSurface: designColors.destructiveSurface,
  success: designColors.success,
  successText: designColors.successText,
  successSurface: designColors.successSurface,
  warning: designColors.warning,
  warningText: designColors.warningText,
  warningSurface: designColors.warningSurface,
  neutralText: designColors.neutralText,
  neutralSurface: designColors.neutralSurface,
  refer: designColors.refer,
  referBg: designColors.referSurface,
  cardEdge: designColors.cardEdge,
  starEmpty: designColors.starEmpty,
  scrim: designColors.scrim,
  dangerBorder: "#FECACA",
  warningBorder: "#FDE68A",
  successBorder: "#A7F3D0",
  referBgEnd: "#ECFDF5",
  referBorder: "#99F6E4",
  referText: "#134E4A",
  referIcon: "#115E59",
  /** Image placeholders, skeleton tracks, pressed rows. */
  fill: designColors.fill,
  supportBg: "#F3F4F6",
  supportIcon: "#4B5563",
  heroOrange: "#EA580C",
  heroOrangeMid: "#F97316",
  heroAmber: "#FBBF24",
  heroBody: "#FFF7ED",
  info: "#1E40AF",
  infoSurface: "#EFF6FF",
  placeholder: "#9CA3AF",
  skeletonTrack: "#E5E1D8",
  skeletonEdge: "#DDD8CE",
} as const

/** Decorative colour that is not UI chrome: tile art, monogram grounds, hero slide fills, people chips. */
export const illustration = {
  tile: {
    food: { from: "#F3B47A", to: "#D9622B" },
    mart: { from: "#9FCB8A", to: "#3F8A55" },
    send: { from: "#8FB8D9", to: "#3F6F9C" },
    experts: { from: "#D9A3C7", to: "#9C4F83" },
    refer: { from: "#5EC4B6", to: "#0F766E" },
    fallback: { from: "#B7A58F", to: "#6F5B47" },
  },
  monogram: [
    { bg: "#FFF3E8", fg: "#9A3412" },
    { bg: "#ECFDF5", fg: "#065F46" },
    { bg: "#EFF6FF", fg: "#1E40AF" },
    { bg: "#F5F3FF", fg: "#5B21B6" },
    { bg: "#FDF2F8", fg: "#9D174D" },
    { bg: "#F0FDFA", fg: "#115E59" },
    { bg: "#FEFCE8", fg: "#854D0E" },
  ],
  slide: { sorted: "#1F2937", community: "#115E59", language: "#1E3A8A" },
  people: ["#FDE68A", "#A7F3D0", "#BFDBFE", "#FBCFE8"],
  ink: "#1F2937",
  accent: "#F97316",
  addGradient: ["#34D399", "#3B82F6", "#9333EA"],
} as const

export const radius = {
  /** Inputs, buttons, chips with a box. */
  control: designRadius.control,
  card: designRadius.card,
  row: 12,
  /** Bottom sheets and dialogs. */
  sheet: designRadius.sheet,
  pill: designRadius.pill,
  /** Hero media (store cover, gallery, banners). */
  hero: designRadius.hero,
} as const

export const type = {
  /** Root-screen large title (Activities, Account). */
  largeTitle: designType.largeTitle,
  /** Money and hero numerals (amounts on Send, totals). */
  display: designType.display,
  title: designType.title,
  /** Section titles and sheet titles. */
  headline: designType.headline,
  /** Title line of a list row or object card. */
  listTitle: designType.listTitle,
  body: designType.body,
  label: designType.label,
  meta: designType.meta,
  /** Smallest text anywhere: 12px. Badges and timestamps only. */
  caption: designType.caption,
} as const

export const space = {
  page: designSpace.page,
  /** Phone page gutter for redesigned screens. */
  gutter: designSpace.gutter,
  tap: designSpace.tap,
  xs: designSpace.xs,
  sm: designSpace.sm,
  md: designSpace.md,
  lg: designSpace.lg,
  xl: designSpace.xl,
  xxl: designSpace.xxl,
} as const

export const motion = {
  fastMs: designMotion.fast,
  sheetMs: designMotion.sheet,
  normalMs: designMotion.normal,
  pressMs: designMotion.press,
  pageMs: designMotion.page,
  /** Scale a pressable settles to while held. */
  pressScale: 0.97,
} as const

/** Shadow presets from tokens.json (native-card, native-face, native-heart, native-cart-bar). */
export const shadows = {
  card: shadow({ opacity: 0.08, radius: 10, offsetY: 4, elevation: 3 }),
  face: shadow({ opacity: 0.06, radius: 8, offsetY: 2, elevation: 2 }),
  heart: shadow({ opacity: 0.12, radius: 4, offsetY: 1, elevation: 2 }),
  cartBar: shadow({ opacity: 0.3, radius: 16, offsetY: 6, elevation: 8 }),
} as const

/** Three elevation levels only: flat (hairline edge), raised (cards), floating (cart bar, sheets). */
export const elevation = {
  flat: shadowNone,
  raised: shadows.card,
  floating: shadows.cartBar,
} as const

type TextStyleSpec = {
  fontSize: number
  lineHeight: number
  fontWeight: "normal"
  letterSpacing?: number
  fontFamily: string
}

/** Text styles. Money and quantities add `numeric` for tabular figures. */
export const textStyles = {
  largeTitle: { fontSize: type.largeTitle, lineHeight: 38, fontWeight: "normal", letterSpacing: -0.6, fontFamily: onestFor("700") },
  moneyHero: { fontSize: designType.moneyHero, lineHeight: 52, fontWeight: "normal", letterSpacing: -0.88, fontFamily: onestFor("700") },
  display: { fontSize: type.display, lineHeight: 52, fontWeight: "normal", letterSpacing: -1.2, fontFamily: onestFor("700") },
  title: { fontSize: type.title, lineHeight: 30, fontWeight: "normal", letterSpacing: -0.4, fontFamily: onestFor("700") },
  headline: { fontSize: type.headline, lineHeight: 26, fontWeight: "normal", letterSpacing: -0.2, fontFamily: onestFor("600") },
  listTitle: { fontSize: type.listTitle, lineHeight: 21, fontWeight: "normal", fontFamily: onestFor("600") },
  body: { fontSize: type.body, lineHeight: 22, fontWeight: "normal", fontFamily: onestFor("400") },
  bodyStrong: { fontSize: type.body, lineHeight: 22, fontWeight: "normal", fontFamily: onestFor("600") },
  label: { fontSize: type.label, lineHeight: 20, fontWeight: "normal", fontFamily: onestFor("600") },
  meta: { fontSize: type.meta, lineHeight: 18, fontWeight: "normal", fontFamily: onestFor("500") },
  caption: { fontSize: type.caption, lineHeight: 16, fontWeight: "normal", letterSpacing: 0.2, fontFamily: onestFor("600") },
} as const satisfies Record<string, TextStyleSpec>

export type TextVariant = keyof typeof textStyles

export const numeric: TextStyle = { fontVariant: ["tabular-nums"] }

export const ui = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.paper },
  page: { paddingHorizontal: space.page, paddingBottom: 40 },
  title: { fontSize: type.title, fontWeight: "700", color: colors.text, letterSpacing: -0.4 },
  subtitle: { marginTop: 8, fontSize: type.body, lineHeight: 22, color: colors.muted },
  linkLeft: { fontSize: type.meta, fontWeight: "500", color: colors.primary },
  body: { fontSize: type.body, color: colors.text },
  meta: { fontSize: type.meta, color: colors.muted },
  label: { fontSize: type.meta, fontWeight: "600", color: colors.text, marginBottom: 8 },
  error: { marginBottom: 12, fontSize: type.meta, color: colors.danger },
  link: { fontSize: type.body, fontWeight: "600", color: colors.primary, textAlign: "center" },
  linkMuted: { fontSize: type.body, color: colors.muted, textAlign: "center" },
  card: {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: radius.card,
  },
})
