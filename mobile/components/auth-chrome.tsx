import { type ReactNode } from "react"
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View , Platform } from "react-native"
import { Link, useRouter, type Href } from "expo-router"
import { prefetchRoute } from "@/lib/prefetch-route"
import { Icon } from "@/components/ui/icon"
import { BackButton } from "@/components/ui/back-button"
import { useTranslation } from "react-i18next"
import Svg, { Path } from "react-native-svg"
import { BRAND } from "@ciuna/shared"
import { useToast } from "@/components/toast-provider"
import { BrandLogo } from "@/components/brand-logo"
import { Screen } from "@/components/screen"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { colors, elevation, radius, space, textStyles, type as typeSize } from "@/lib/theme"

/** Width at which auth stops being a full-bleed phone screen and becomes a centred card (the design's 768 breakpoint). */
const AUTH_CARD_BREAKPOINT = 768
const AUTH_CARD_WIDTH = 440

/**
 * The one shell for every signed-out screen. Under 768px it is the phone layout: 16px gutters and the main action in
 * a bar pinned to the bottom. From 768px up it is a single centred card, 440px wide, on the canvas with the logo
 * above it, and the action sits inline under the form so nothing stretches across a laptop screen.
 */
export function AuthFrame({ children, footer, hasOwnLogo = false }: { children: ReactNode; footer?: ReactNode; hasOwnLogo?: boolean }) {
  const { width } = useWindowDimensions()
  const wide = width >= AUTH_CARD_BREAKPOINT
  if (!wide) {
    return (
      <Screen keyboard>
        <ScrollView style={styles.frameScroll} contentContainerStyle={styles.frameContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {children}
        </ScrollView>
        {footer ? <StickyActionBar>{footer}</StickyActionBar> : null}
      </Screen>
    )
  }
  return (
    <Screen keyboard>
      <ScrollView style={styles.frameScroll} contentContainerStyle={styles.wideContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {hasOwnLogo ? null : (
          <View style={styles.wideLogo}>
            <BrandLogo height={28} />
          </View>
        )}
        <View style={styles.card}>
          {children}
          {footer ? <View style={styles.cardFooter}>{footer}</View> : null}
        </View>
      </ScrollView>
    </Screen>
  )
}

export function useAuthBack() {
  const router = useRouter()
  return () => {
    if (router.canGoBack()) router.back()
    else router.replace("/auth/welcome" as Href)
  }
}

/** Back, and nothing else: the design's auth header is one 40 pt white circle. Language is chosen on Welcome. */
export function AuthTopBar({ onBack }: { onBack?: () => void }) {
  const fallback = useAuthBack()
  const { t } = useTranslation("app")
  return (
    <View style={styles.topBar}>
      <BackButton onPress={onBack ?? fallback} label={t("common.back", { defaultValue: "Back" })} />
    </View>
  )
}

/** Inline message above an auth form: red for a failed attempt, amber for a locked account. */
export function AuthNotice({ tone, text }: { tone: "error" | "warn"; text: string }) {
  return (
    <View style={[styles.notice, tone === "warn" ? styles.noticeWarn : styles.noticeError]} accessibilityRole="alert">
      <Text style={[styles.noticeText, tone === "warn" ? styles.noticeTextWarn : styles.noticeTextError]}>{text}</Text>
    </View>
  )
}

export function AuthTitle({ children, compact }: { children: ReactNode; compact?: boolean }) {
  return <Text style={compact ? styles.titleCompact : styles.title}>{children}</Text>
}

export function AuthSubtitle({ children }: { children: ReactNode }) {
  return <Text style={styles.subtitle}>{children}</Text>
}

export function SocialAuth({
  googleLabel,
  appleLabel,
  orLabel,
  onGoogle,
  onApple,
  disabled,
}: {
  googleLabel: string
  appleLabel: string
  orLabel: string
  onGoogle: () => void
  onApple: () => void
  disabled?: boolean
}) {
  const apple = <AppleSignInButton label={appleLabel} onPress={onApple} disabled={disabled} />
  const google = <GoogleOutlineButton label={googleLabel} onPress={onGoogle} disabled={disabled} />
  return (
    <View>
      {/* Google first on Android, Apple first everywhere else (SocialButton). */}
      {Platform.OS === "android" ? google : apple}
      {Platform.OS === "android" ? apple : google}
      <OrDivider label={orLabel} />
    </View>
  )
}

export function GoogleOutlineButton({
  label,
  onPress,
  disabled,
}: {
  label: string
  onPress: () => void
  disabled?: boolean
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <View style={[styles.socialBtn, disabled && styles.disabled]}>
        <GoogleMark />
        <Text style={styles.socialLabel}>{label}</Text>
      </View>
    </Pressable>
  )
}

export function AppleSignInButton({
  label,
  onPress,
  disabled,
}: {
  label: string
  onPress: () => void
  disabled?: boolean
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={styles.appleWrap}
    >
      <View style={[styles.socialBtn, styles.appleBtn, disabled && styles.disabled]}>
        <AppleMark />
        <Text style={[styles.socialLabel, styles.appleLabel]}>{label}</Text>
      </View>
    </Pressable>
  )
}

export function OrDivider({ label = "Or" }: { label?: string }) {
  return (
    <View style={styles.orWrap}>
      <View style={styles.orLine} />
      <Text style={styles.orLabel}>{label}</Text>
      <View style={styles.orLine} />
    </View>
  )
}

export function AuthFooter({ prompt, href, action, replace, tight }: { prompt: string; href: Href; action: string; /** Inside a footer bar that already spaces its children by 8: add 8 more so the link sits 16 under the button, as on sign in. */ tight?: boolean; /** Swap this screen instead of stacking another on top (sign in and sign up point at each other). */ replace?: boolean }) {
  return (
    <View style={[styles.footer, tight && styles.footerTight]}>
      <Text style={styles.footerMuted}>{prompt} </Text>
      <Link href={href} replace={replace} asChild>
        <Pressable
          hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
          accessibilityRole="link"
          onHoverIn={() => prefetchRoute(href)}
          onPressIn={() => prefetchRoute(href)}
        >
          <Text style={styles.footerLink}>{action}</Text>
        </Pressable>
      </Link>
    </View>
  )
}

export function PasswordEye({ show, onToggle }: { show: boolean; onToggle: () => void }) {
  return (
    <Pressable onPress={onToggle} style={styles.eye} accessibilityRole="button" accessibilityLabel={show ? "Hide password" : "Show password"}>
      {show ? <Icon name="eyeOff" size={18} color={colors.muted} strokeWidth={2} /> : <Icon name="eye" size={18} color={colors.muted} strokeWidth={2} />}
    </Pressable>
  )
}

function GoogleMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 48 48">
      <Path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  )
}

function AppleMark() {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24">
      <Path
        fill="#FFFFFF"
        d="M16.37 12.76c.03-2.53 2.07-3.75 2.16-3.8-1.18-1.72-3.01-1.96-3.66-1.98-1.56-.16-3.04.92-3.83.92-.79 0-2.01-.9-3.31-.87-1.7.02-3.27 1-4.14 2.53-1.77 3.06-.45 7.59 1.27 10.07.84 1.21 1.84 2.57 3.15 2.52 1.26-.05 1.74-.82 3.26-.82 1.52 0 1.95.82 3.28.79 1.36-.02 2.22-1.23 3.05-2.45.96-1.4 1.36-2.76 1.38-2.83-.03-.01-2.65-1.02-2.68-4.08zM14.5 6.4c.7-.84 1.16-2.01 1.04-3.18-1 .04-2.22.67-2.94 1.51-.64.74-1.21 1.94-1.06 3.08 1.12.09 2.27-.57 2.96-1.41z"
      />
    </Svg>
  )
}

const styles = StyleSheet.create({
  frameScroll: { flex: 1 },
  frameContent: { flexGrow: 1, paddingTop: 8, paddingHorizontal: 16, paddingBottom: 24 },
  wideContent: { flexGrow: 1, alignItems: "center", justifyContent: "center", paddingVertical: 40, paddingHorizontal: 24 },
  wideLogo: { marginBottom: 24 },
  card: {
    width: "100%",
    maxWidth: AUTH_CARD_WIDTH,
    backgroundColor: colors.paper,
    borderRadius: 28,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: 32,
    paddingTop: 24,
    paddingBottom: 32,
    ...elevation.raised,
  },
  cardFooter: { marginTop: 8, gap: 8 },
  notice: { borderRadius: radius.row, padding: 12, marginBottom: 12 },
  noticeError: { backgroundColor: colors.dangerSurface },
  noticeWarn: { backgroundColor: colors.warningSurface },
  noticeText: { fontSize: typeSize.meta, lineHeight: 20, fontWeight: "600" },
  noticeTextError: { color: colors.danger },
  noticeTextWarn: { color: colors.warningText },
  topBar: { flexDirection: "row", alignItems: "center", minHeight: 48, marginBottom: 8 },
  backCircle: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: colors.surface, ...elevation.raised },
  iconHit: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  langSlot: { flex: 1, alignItems: "flex-start" },
  helpCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  title: { ...textStyles.largeTitle, color: colors.text, marginBottom: 20 },
  titleCompact: { ...textStyles.largeTitle, fontSize: 28, lineHeight: 34, color: colors.text, marginBottom: 8 },
  subtitle: { ...textStyles.body, color: colors.muted, marginBottom: 16 },
  socialBtn: {
    minHeight: 52,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
  },
  socialLabel: { marginLeft: 10, fontSize: 16, lineHeight: 20, fontWeight: "600", color: colors.text },
  appleWrap: { marginBottom: 16 },
  appleBtn: { backgroundColor: "#000000", borderColor: "#000000" },
  appleLabel: { color: "#FFFFFF" },
  disabled: { opacity: 0.45 },
  orWrap: { flexDirection: "row", alignItems: "center", marginVertical: 20 },
  orLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  orLabel: {
    paddingHorizontal: 12,
    fontSize: typeSize.meta,
    color: colors.muted,
  },
  footer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 16,
  },
  footerTight: { marginTop: 8 },
  footerMuted: { fontSize: 14, color: colors.muted },
  footerLink: { fontSize: 14, fontWeight: "600", color: colors.primary },
  eye: { height: 44, width: 44, alignItems: "center", justifyContent: "center" },
})
