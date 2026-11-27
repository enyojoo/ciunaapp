import { useEffect, useState } from "react"
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { createElement } from "react"
import { WebView } from "react-native-webview"
import { Lock, ShieldCheck, X } from "lucide-react-native"
import { useTranslation } from "react-i18next"
import { ModalToastHost } from "@/components/toast-provider"
import { PrimaryButton } from "@/components/primary-button"
import { openInAppBrowser } from "@/lib/in-app-browser"
import { useWebCenteredModal } from "@/lib/web-centered-modal"
import { colors, radius, type as typeSize } from "@/lib/theme"

/**
 * Identity verification surface, one sheet on every platform.
 * - Native: the verification page runs inside the sheet in a WebView (a top-level document, not an iframe).
 * - Web: the partner page answers `X-Frame-Options: DENY`, so a browser refuses to show it in an iframe. The sheet stays as
 *   Ciuna's own drop-up with the status, and the page opens in a small window that the tap itself opens (see the bridge).
 *   If the partner ever allows framing from our domains, set EXPO_PUBLIC_KYC_EMBED_WEB=1 and the page loads inside this sheet.
 */
const EMBED_ON_WEB = process.env.EXPO_PUBLIC_KYC_EMBED_WEB === "1"

/** A DOM iframe (web only; never rendered on native). */
const Iframe = (props: Record<string, unknown>) => createElement("iframe", props)
export function BitbankerKycSheet({
  visible,
  url,
  onClose,
  onRefreshStatus,
  waitingForPartner,
  onOpenPartner,
  partnerOpened,
  partnerClosed,
  popupBlocked,
}: {
  visible: boolean
  url: string
  onClose: () => void
  onRefreshStatus: () => void
  /** Show “waiting” copy while we poll eligibility. */
  waitingForPartner?: boolean
  /** Web: open (or reopen) the verification window. Called from a tap, so the browser allows it. */
  onOpenPartner?: () => void
  /** Web: the window was opened at least once. */
  partnerOpened?: boolean
  /** Web: the person closed the window; we are checking the result. */
  partnerClosed?: boolean
  /** Web: the browser refused to open the window. */
  popupBlocked?: boolean
}) {
  const { t } = useTranslation("app")
  const dialog = useWebCenteredModal()
  const insets = useSafeAreaInsets()
  const androidTop =
    Platform.OS === "android" ? Math.max(insets.top, StatusBar.currentHeight ?? 0) : 0
  const [loading, setLoading] = useState(true)
  const [opening, setOpening] = useState(false)

  /** Native always embeds. Web embeds only when the partner allows framing (see the flag above). */
  const embedInSheet = Platform.OS !== "web" || EMBED_ON_WEB

  useEffect(() => {
    if (visible && url) setLoading(true)
  }, [visible, url])

  const openPartner = () => {
    if (!url) return
    if (onOpenPartner) {
      onOpenPartner()
      return
    }
    setOpening(true)
    void openInAppBrowser(url)
      .catch(() => {
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.open(url, "_blank", "noopener,noreferrer")
        }
      })
      .finally(() => setOpening(false))
  }

  const title = t("verification.kycBridge.screenTitle", { defaultValue: "Verify your identity" })

  const header = (
    <View style={styles.header}>
      <View style={styles.titleWrap}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        <View style={styles.secureRow}>
          <Lock size={12} color={colors.muted} strokeWidth={2.4} />
          <Text style={styles.secureText}>{t("verification.kycBridge.secureTitle", { defaultValue: "Secure verification" })}</Text>
        </View>
      </View>
      <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel={t("verification.kycBridge.closeLabel", { defaultValue: "Close verification" })} hitSlop={8}>
        <View style={styles.close}>
          <X size={20} color={colors.text} strokeWidth={2} />
        </View>
      </Pressable>
    </View>
  )

  const body = embedInSheet ? (
    <View style={styles.embedRoot}>
      {loading ? (
        <View style={styles.spinner}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.spinnerText}>{t("verification.kycBridge.nativeLoading", { defaultValue: "Opening secure verification…" })}</Text>
        </View>
      ) : null}
      {url && Platform.OS === "web" ? (
        <Iframe
          src={url}
          title={title}
          allow="camera; microphone; fullscreen; clipboard-write"
          onLoad={() => setLoading(false)}
          style={{ border: 0, width: "100%", height: "100%", flex: 1 }}
        />
      ) : url ? (
        <WebView
          source={{ uri: url }}
          style={styles.webView}
          onLoadStart={() => setLoading(true)}
          onLoadEnd={() => setLoading(false)}
          onError={() => setLoading(false)}
          allowsInlineMediaPlayback
          mediaPlaybackRequiresUserAction={false}
          mediaCapturePermissionGrantType="grant"
          javaScriptEnabled
          domStorageEnabled
          startInLoadingState
        />
      ) : null}
    </View>
  ) : (
    <View style={styles.webFallback}>
      <View style={styles.webIcon}>
        <ShieldCheck size={28} color={colors.primaryDeep} strokeWidth={2.2} />
      </View>
      <Text style={styles.webTitle}>{t("verification.kycBridge.inAppSecureTitle", { defaultValue: "Verification opens in a new window" })}</Text>
      <Text style={styles.webBody}>
        {t("verification.kycBridge.inAppSecureBody", { defaultValue: "Finish the steps there, then come back. This screen updates by itself when you're verified." })}
      </Text>
      {popupBlocked ? (
        <Text style={styles.blockedText} accessibilityRole="alert">
          {t("verification.kycBridge.popupBlocked", { defaultValue: "Your browser blocked the window. Tap the button to open it." })}
        </Text>
      ) : null}
      {partnerClosed ? (
        <View style={styles.waitingRow}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.waitingText}>{t("verification.kycBridge.closedCheck", { defaultValue: "Window closed. Checking your result…" })}</Text>
        </View>
      ) : waitingForPartner && partnerOpened ? (
        <View style={styles.waitingRow}>
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.waitingText}>{t("verification.kycBridge.waitingPartner", { defaultValue: "Waiting for you to finish…" })}</Text>
        </View>
      ) : null}
      <PrimaryButton
        label={
          opening
            ? t("verification.kycBridge.opening", { defaultValue: "Opening…" })
            : partnerOpened && !popupBlocked
              ? t("verification.kycBridge.reopen", { defaultValue: "Open it again" })
              : t("verification.kycBridge.openPartner", { defaultValue: "Open verification window" })
        }
        variant={partnerOpened && !popupBlocked ? "secondary" : "primary"}
        onPress={openPartner}
        busy={opening}
      />
      <PrimaryButton
        label={t("verification.kycBridge.refreshAfter", { defaultValue: "I've finished, check status" })}
        variant="ghost"
        onPress={() => {
          onRefreshStatus()
          onClose()
        }}
      />
    </View>
  )

  const content = (
    <>
      {header}
      {body}
      {visible ? <ModalToastHost /> : null}
    </>
  )

  if (dialog) {
    return (
      <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
        <View style={styles.dialogOverlay}>
          <View style={[styles.dialogPanel, !embedInSheet && styles.dialogPanelCompact]}>{content}</View>
        </View>
      </Modal>
    )
  }

  if (Platform.OS === "web") {
    // Phone-width web: a drop-up from the bottom edge instead of a full-screen page.
    return (
      <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
        <View style={styles.dropUpOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t("verification.kycBridge.closeLabel", { defaultValue: "Close verification" })} />
          <View style={[styles.dropUp, embedInSheet && styles.dropUpTall]}>{content}</View>
        </View>
      </Modal>
    )
  }

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.sheet, androidTop > 0 ? { paddingTop: androidTop } : null]}>{content}</View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  dialogOverlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(15, 23, 42, 0.45)",
    padding: 24,
  },
  dialogPanel: {
    width: "100%",
    maxWidth: 880,
    height: "90%",
    maxHeight: 900,
    borderRadius: radius.card,
    overflow: "hidden",
    backgroundColor: colors.paper,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  dialogPanelCompact: {
    height: "auto",
    maxHeight: 560,
  },
  sheet: {
    flex: 1,
    backgroundColor: colors.paper,
    ...(Platform.OS === "web" ? { height: "100%" as const } : null),
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  titleWrap: { flex: 1, marginRight: 12, gap: 2 },
  title: { fontSize: typeSize.label, fontWeight: "700", color: colors.text },
  secureRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  secureText: { fontSize: typeSize.caption, color: colors.muted },
  dropUpOverlay: { flex: 1, justifyContent: "flex-end", backgroundColor: "rgba(15, 23, 42, 0.45)" },
  dropUp: {
    maxHeight: "92%",
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    overflow: "hidden",
    backgroundColor: colors.paper,
  },
  dropUpTall: { height: "92%" },
  blockedText: { fontSize: typeSize.meta, lineHeight: 20, color: colors.warningText, textAlign: "center", maxWidth: 360 },
  close: {
    width: 40,
    height: 40,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  embedRoot: { flex: 1, minHeight: 0, position: "relative" },
  webView: { flex: 1 },
  spinner: {
    position: "absolute",
    top: "40%",
    left: 0,
    right: 0,
    alignItems: "center",
    gap: 12,
    zIndex: 1,
  },
  spinnerText: { fontSize: typeSize.meta, color: colors.muted },
  webFallback: {
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 32,
    gap: 14,
    alignItems: "center",
  },
  webIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.heroBody,
    marginBottom: 4,
  },
  webTitle: {
    fontSize: typeSize.headline,
    fontWeight: "700",
    color: colors.text,
    textAlign: "center",
  },
  webBody: {
    fontSize: typeSize.meta,
    lineHeight: 20,
    color: colors.muted,
    textAlign: "center",
    maxWidth: 360,
    marginBottom: 4,
  },
  waitingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },
  waitingText: { fontSize: typeSize.meta, color: colors.muted, fontWeight: "600" },
})
