import "@/lib/nativewind-flags"
import { OfflineBanner } from "@/components/offline-banner"
import "../global.css"
import "@/lib/web-crypto"
import { useFonts } from "expo-font"
import { Stack, useRouter } from "expo-router"
import * as SplashScreen from "expo-splash-screen"
import { StatusBar } from "expo-status-bar"
import { useEffect, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Platform, Pressable, StyleSheet, Text, View } from "react-native"
import { SafeAreaProvider } from "react-native-safe-area-context"
import { GestureHandlerRootView } from "react-native-gesture-handler"
import { ResponsiveAppShell } from "@/components/layout/responsive-app-shell"
import { SessionRestoreCanvas } from "@/components/layout/session-restore-canvas"
import { ShellAwareSafeArea } from "@/components/layout/shell-aware-safe-area"
import { WebViewportFrame } from "@/components/layout/web-viewport-frame"
import { OfficeConfigLiveSync } from "@/components/office-config-live-sync"
import { ToastProvider } from "@/components/toast-provider"
import { AuthProvider, useAuth } from "@/lib/auth-context"
import { PushRegistration } from "@/components/push-registration"
import { ExternalLinkProvider } from "@/lib/external-link"
import { installErrorReporting, reportClientError } from "@/lib/error-reporting"
import { plainHeaderItem } from "@/lib/header-items"
import { BackButton } from "@/components/ui/back-button"
import { fontFiles, installOnestEverywhere, onestFor } from "@/lib/fonts"
import i18n, { hydrateLocale } from "@/lib/i18n"
import { ResponsiveLayoutProvider } from "@/lib/responsive-layout"
import { stackMotion } from "@/lib/stack-motion"
import { colors, radius, type as typeSize } from "@/lib/theme"

installErrorReporting()

if (Platform.OS !== "web") {
  void SplashScreen.preventAutoHideAsync()
}

/** Shown by the router when a screen throws while rendering; the error is reported and the user can retry. */
export function ErrorBoundary({ error, retry }: { error: Error; retry: () => Promise<void> }) {
  const { t } = useTranslation("app")
  useEffect(() => reportClientError(error, { fatal: true, route: "render" }), [error])
  return (
    <View style={styles.errorRoot}>
      <Text style={styles.errorTitle}>{t("errors.generic")}</Text>
      <Pressable accessibilityRole="button" onPress={() => void retry()} style={styles.errorButton}>
        <Text style={styles.errorButtonLabel}>{t("common.retry")}</Text>
      </Pressable>
    </View>
  )
}

installOnestEverywhere()
void i18n.isInitialized

/** The design's Back control inside native stack headers. */
function StackBack() {
  const router = useRouter()
  const { t } = useTranslation("common")
  // A deep link has no history: Back then goes Home instead of disappearing.
  return <BackButton onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))} label={t("back", { defaultValue: "Back" })} />
}

export default function RootLayout() {
  const { t } = useTranslation("app")
  const [fontsLoaded, fontError] = useFonts(fontFiles)

  useEffect(() => {
    void hydrateLocale()
  }, [])

  useEffect(() => {
    if (Platform.OS === "web") return
    if (fontsLoaded || fontError) {
      void SplashScreen.hideAsync()
      return
    }
    const t = setTimeout(() => void SplashScreen.hideAsync(), 3000)
    return () => clearTimeout(t)
  }, [fontsLoaded, fontError])

  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return
    const html = document.documentElement
    const body = document.body
    const root = document.getElementById("root")
    html.style.height = "100%"
    html.style.backgroundColor = colors.paper
    body.style.height = "100%"
    body.style.margin = "0"
    body.style.backgroundColor = colors.paper
    if (root) {
      root.style.height = "100%"
      root.style.display = "flex"
      root.style.flexDirection = "column"
      root.style.minHeight = "100%"
      root.style.backgroundColor = colors.paper
    }
  }, [])

  // Web paints immediately (system font until Onest arrives). Native keeps the splash until the faces load.
  if (Platform.OS !== "web" && !fontsLoaded && !fontError) {
    return null
  }

  return (
    <GestureHandlerRootView style={styles.gestureRoot}>
    <SafeAreaProvider>
      <AuthProvider>
        <ResponsiveLayoutProvider>
          <ShellAwareSafeArea>
            <ToastProvider>
              <ExternalLinkProvider>
                <OfficeConfigLiveSync />
                <PushRegistration />
                <StatusBar style="dark" />
                <RootChrome>
                    <View style={styles.navRoot}>
                    <Stack
                      screenOptions={{
                        ...stackMotion,
                        headerStyle: { backgroundColor: colors.paper },
                        headerShadowVisible: false,
                        headerTintColor: colors.text,
                        headerBackVisible: false,
                        headerLeft: () => <StackBack />,
                        unstable_headerLeftItems: plainHeaderItem(<StackBack />),
                        headerTitleStyle: { fontSize: 17, fontWeight: "normal", color: colors.text, fontFamily: onestFor("600") },
                        headerTitleAlign: "center",
                        // Screens that show a header get the native one (system back, swipe, iOS glass). Screens with a
                        // cover photo or custom actions draw `NavBar` themselves and keep headerShown off.
                      }}
                    >
                      <Stack.Screen name="index" />
                      <Stack.Screen name="auth" />
                      <Stack.Screen name="(app)" />
                      <Stack.Screen name="pin" />
                      <Stack.Screen name="pin-setup" options={{ headerShown: true, title: "" }} />
                      <Stack.Screen name="send" options={{ headerShown: false, gestureEnabled: true, fullScreenGestureEnabled: true }} />
                      <Stack.Screen name="food" />
                      <Stack.Screen name="mart" />
                      <Stack.Screen name="experts" />
                      <Stack.Screen name="security" options={{ headerShown: true, title: t("security.title") }} />
                      <Stack.Screen name="devices" options={{ headerShown: true, title: t("security.signedInTitle") }} />
                      <Stack.Screen name="notifications" options={{ headerShown: true, title: t("notifications.title") }} />
                      <Stack.Screen name="delete-account" options={{ headerShown: true, title: t("deleteAccount.title") }} />
                      <Stack.Screen name="support" options={{ headerShown: true, title: t("support.title") }} />
                      <Stack.Screen name="support/requests" options={{ headerShown: true, title: t("support.req.myRequests") }} />
                      <Stack.Screen name="support/new" options={{ headerShown: true, title: t("support.req.newRequest") }} />
                      <Stack.Screen name="support/[id]" options={{ headerShown: true, title: t("support.req.threadTitle") }} />
                      <Stack.Screen name="legal" options={{ headerShown: true, title: t("more.legal", { ns: "common", defaultValue: "Legal" }) }} />
                      <Stack.Screen name="recipients/index" options={{ headerShown: true, title: t("recipients.title") }} />
                      <Stack.Screen name="recipients/form" options={{ headerShown: true, title: "" }} />
                      <Stack.Screen name="profile" options={{ headerShown: true, title: t("profile.title") }} />
                      <Stack.Screen name="addresses" options={{ headerShown: true, title: t("addresses.title") }} />
                      <Stack.Screen name="verification/index" options={{ headerShown: true, title: t("verification.hubTitle") }} />
                      <Stack.Screen name="verification/check" options={{ headerShown: false }} />
                      <Stack.Screen name="verification/bitbanker" options={{ headerShown: false }} />
                      <Stack.Screen name="verification/identity" options={{ headerShown: true, title: "" }} />
                      <Stack.Screen name="verification/address" options={{ headerShown: true, title: "" }} />
                      <Stack.Screen name="limits" options={{ headerShown: true, title: t("limits.title") }} />
                      <Stack.Screen name="referrals" options={{ headerShown: true, title: t("referrals.pageTitle") }} />
                      <Stack.Screen name="search" options={{ gestureEnabled: true }} />
                      <Stack.Screen name="dev/gallery" options={{ headerShown: true, title: "UI gallery" }} />
                      <Stack.Screen name="favourites" options={{ headerShown: true, title: t("favourites.title", { defaultValue: "Favourites" }) }} />
                      <Stack.Screen name="orders/[id]/chat" options={{ headerShown: true, title: t("chat.title", { defaultValue: "Chat with seller" }) }} />
                      <Stack.Screen name="orders/[id]" options={{ headerShown: true, title: "Order" }} />
                      <Stack.Screen name="receipt/[kind]/[id]" options={{ headerShown: true, title: t("receipt.title") }} />
                    </Stack>
                    </View>
                </RootChrome>
              </ExternalLinkProvider>
            </ToastProvider>
          </ShellAwareSafeArea>
        </ResponsiveLayoutProvider>
      </AuthProvider>
    </SafeAreaProvider>
    </GestureHandlerRootView>
  )
}

function RootChrome({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth()
  const restoring = Platform.OS === "web" && loading && !user

  if (restoring) {
    return <SessionRestoreCanvas />
  }

  return (
    <View style={styles.chrome}>
      <WebViewportFrame>
        <ResponsiveAppShell>{children}</ResponsiveAppShell>
      </WebViewportFrame>
      <OfflineBanner />
    </View>
  )
}

const styles = StyleSheet.create({
  gestureRoot: { flex: 1 },
  errorRoot: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16, padding: 24, backgroundColor: colors.paper },
  errorTitle: { fontSize: typeSize.headline, fontWeight: "600", color: colors.text, textAlign: "center" },
  errorButton: { minHeight: 48, paddingHorizontal: 24, borderRadius: radius.control, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary },
  errorButtonLabel: { fontSize: typeSize.body, fontWeight: "600", color: colors.onPrimary },
  chrome: { flex: 1, width: "100%", minHeight: 0, height: Platform.OS === "web" ? "100%" : undefined },
  navRoot: {
    flex: 1,
    width: "100%",
    minHeight: 0,
    height: Platform.OS === "web" ? "100%" : undefined,
  },
})
