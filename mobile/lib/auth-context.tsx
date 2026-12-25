import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react"
import { AppState, Platform } from "react-native"
import * as Linking from "expo-linking"
import * as WebBrowser from "expo-web-browser"
import type { User } from "@supabase/supabase-js"
import { supabase, clearInvalidPersistedAuthSession } from "./supabase"
import i18n, { setAppLocale, type AppLocale, SUPPORTED_LOCALES } from "./i18n"
import { apiFetch } from "./api"
import { clearMyCommunities } from "./community"
import { unregisterPush } from "./push-registration"
import { isAppleWebSignInCanceled, signInWithAppleWeb } from "./apple-sign-in-web"
import { openInAppBrowser } from "./in-app-browser"
import {
  isOAuthCancelled,
  isSupabaseSiteUrlFallback,
  mapOAuthCallbackError,
  OAUTH_INCOMPLETE,
  oauthRedirectsMatch,
  parseAuthCallbackUrl,
  urlMayBeAuthCallback,
} from "./oauth-callback"
import { getOAuthRedirectUri, getWebsiteOAuthBounceUri } from "./oauth-redirect"
import { isExpoGo } from "./expo-go"
import { hasPin, RELOCK_AFTER_MS } from "./pin"

WebBrowser.maybeCompleteAuthSession()

type Profile = {
  id: string
  email: string
  first_name?: string
  last_name?: string
  phone?: string | null
  base_currency?: string | null
  avatar_url?: string | null
  preferred_language?: AppLocale | null
}

export type EmailCodeKind = "login" | "signup"

type AuthCtx = {
  user: User | null
  profile: Profile | null
  loading: boolean
  pinUnlocked: boolean
  unlockPin: () => void
  signIn: (email: string, password: string) => Promise<{ error: string | null }>
  /**
   * Step 1 of email sign-in: checks the password on the server (lockout and attempt logging included) without creating a
   * session on this device, then emails a 6-digit code. Finish with `verifyEmailCode(email, code, "login")`.
   */
  startEmailSignIn: (email: string, password: string) => Promise<{ error: string | null; locked?: boolean }>
  /** Confirms the emailed code and signs the person in. `signup` confirms a new account; `login` completes a sign-in. */
  verifyEmailCode: (email: string, code: string, kind: EmailCodeKind) => Promise<{ error: string | null }>
  /** Sends a fresh code for the same step. */
  resendEmailCode: (email: string, kind: EmailCodeKind) => Promise<{ error: string | null }>
  signInWithGoogle: () => Promise<{ error: string | null }>
  signInWithApple: () => Promise<{ error: string | null }>
  /** `signedIn` is true when the account is usable at once; false when the project requires email confirmation first. */
  signUp: (email: string, password: string, fullName: string) => Promise<{ error: string | null; signedIn: boolean }>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
}

const Ctx = createContext<AuthCtx | null>(null)

function dismissOAuthBrowser() {
  try {
    const result = WebBrowser.dismissBrowser() as Promise<unknown> | undefined
    if (result && typeof result.catch === "function") void result.catch(() => undefined)
  } catch {
    // ignore
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(true)
  const [pinUnlocked, setPinUnlocked] = useState(false)
  const oauthErrorRef = useRef<string | null>(null)
  const backgroundedAt = useRef<number | null>(null)
  const oauthInFlightRef = useRef(false)

  const appliedUserId = useRef<string | null>(null)

  /**
   * Applies the signed-in user. The user, their profile and whether the PIN lock applies are set together, so a user
   * without a PIN never passes through the PIN screen on the way to the app. A repeat for the same user (a token
   * refresh) only refreshes the profile and leaves an unlocked app unlocked.
   */
  const applySessionUser = useCallback(async (sessionUser: User | null) => {
    if (!sessionUser) {
      appliedUserId.current = null
      setUser(null)
      setProfile(null)
      setPinUnlocked(false)
      return
    }
    const sameUser = appliedUserId.current === sessionUser.id
    const locked = sameUser ? null : await hasPin(sessionUser.id)
    appliedUserId.current = sessionUser.id
    if (!sameUser) setPinUnlocked(!locked)
    setUser(sessionUser)
    void supabase
      .from("users")
      .select("*")
      .eq("id", sessionUser.id)
      .maybeSingle()
      .then(async ({ data }) => {
        if (appliedUserId.current !== sessionUser.id) return
        const row = data as Profile | null
        setProfile(row)
        const pref = row?.preferred_language
        if (pref && (SUPPORTED_LOCALES as readonly string[]).includes(pref) && (i18n.language || "en").split("-")[0] !== pref) {
          await setAppLocale(pref)
        }
      })
  }, [])

  const consumeOAuthCallback = useCallback(async (url: string): Promise<boolean> => {
    if (oauthInFlightRef.current) return false
    const { code, accessToken, refreshToken, error, errorDescription } = parseAuthCallbackUrl(url)
    if (error) {
      oauthErrorRef.current = mapOAuthCallbackError(error, errorDescription)
      return false
    }
    if (!code && !accessToken) return false
    dismissOAuthBrowser()
    oauthInFlightRef.current = true
    try {
      if (code) {
        const existing = await supabase.auth.getSession()
        if (existing.data.session?.access_token) return true
        const { error: exErr } = await supabase.auth.exchangeCodeForSession(code)
        if (exErr) {
          oauthErrorRef.current = exErr.message || "Could not complete sign-in. Try again."
          return false
        }
        return true
      }
      if (accessToken) {
        const { error: sErr } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken ?? "",
        })
        if (sErr) {
          oauthErrorRef.current = sErr.message || "Could not complete sign-in. Try again."
          return false
        }
        return true
      }
      return false
    } finally {
      oauthInFlightRef.current = false
    }
  }, [])

  useEffect(() => {
    let mounted = true
    const linkSub = Linking.addEventListener("url", (event) => {
      void consumeOAuthCallback(event.url)
    })
    void (async () => {
      const [sessionResult, initialUrl] = await Promise.all([supabase.auth.getSession(), Linking.getInitialURL()])
      if (sessionResult.error) await clearInvalidPersistedAuthSession()
      const webHref = Platform.OS === "web" && typeof window !== "undefined" ? window.location.href : null
      let consumedOAuth = false
      if (urlMayBeAuthCallback(initialUrl)) {
        consumedOAuth = (await consumeOAuthCallback(initialUrl as string)) || consumedOAuth
      }
      if (urlMayBeAuthCallback(webHref)) {
        consumedOAuth = (await consumeOAuthCallback(webHref as string)) || consumedOAuth
      }
      const latest = consumedOAuth ? await supabase.auth.getSession() : sessionResult
      if (!mounted) return
      try {
        await applySessionUser(latest.data.session?.user ?? null)
      } finally {
        if (mounted) setLoading(false)
      }
    })()
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      void applySessionUser(session?.user ?? null)
    })
    return () => {
      mounted = false
      linkSub.remove()
      sub.subscription.unsubscribe()
    }
  }, [applySessionUser, consumeOAuthCallback])

  const signIn = useCallback(async (email: string, password: string) => {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (error) {
        console.warn("signInWithPassword:", error.message, error.code ?? "", error.status ?? "")
        return { error: error.message }
      }
      if (data.session) {
        await supabase.auth.setSession({
          access_token: data.session.access_token,
          refresh_token: data.session.refresh_token,
        })
      }
      await applySessionUser(data.user)
      return { error: null }
    } catch (e) {
      const message = e instanceof Error ? e.message : "Unable to sign in"
      console.warn("signIn threw:", message)
      return { error: message }
    }
  }, [applySessionUser])

  const waitForOAuthSession = useCallback(async () => {
    const deadline = Date.now() + (isExpoGo ? 15_000 : 3_000)
    while (Date.now() < deadline) {
      const { data } = await supabase.auth.getSession()
      if (data.session?.access_token) return { error: null as string | null }
      if (oauthErrorRef.current) break
      await new Promise((r) => setTimeout(r, 100))
    }
    while (oauthInFlightRef.current && Date.now() < deadline + 2_000) {
      await new Promise((r) => setTimeout(r, 50))
    }
    const { data } = await supabase.auth.getSession()
    if (data.session?.access_token) return { error: null }
    const msg = oauthErrorRef.current
    oauthErrorRef.current = null
    if (msg && isOAuthCancelled(msg)) return { error: null }
    if (msg) return { error: msg }
    return { error: OAUTH_INCOMPLETE }
  }, [])

  const signInWithOAuth = useCallback(
    async (provider: "google" | "apple") => {
      oauthErrorRef.current = null
      const googleParams = provider === "google" ? { queryParams: { prompt: "select_account" as const } } : {}

      const start = async (redirectTo: string) => {
        const { data, error } = await supabase.auth.signInWithOAuth({
          provider,
          options: { redirectTo, skipBrowserRedirect: true, ...googleParams },
        })
        if (error) return { redirectTo, authUrl: null as string | null, error: error.message, rejected: null as string | null }
        const authUrl = data.url
        if (!authUrl) return { redirectTo, authUrl: null, error: `Could not start ${provider} sign-in`, rejected: null }
        try {
          const u = new URL(authUrl)
          const redirectInAuth = u.searchParams.get("redirect_to") ?? u.searchParams.get("redirectTo")
          const decoded = redirectInAuth ? decodeURIComponent(redirectInAuth) : null
          if (isSupabaseSiteUrlFallback(decoded, redirectTo) || (decoded && !oauthRedirectsMatch(decoded, redirectTo))) {
            return { redirectTo, authUrl, error: null, rejected: decoded ?? redirectTo }
          }
        } catch {
          // ignore parse errors
        }
        return { redirectTo, authUrl, error: null as string | null, rejected: null as string | null }
      }

      let result = await start(getOAuthRedirectUri())
      if (!result.error && result.rejected && Platform.OS !== "web") {
        result = await start(getWebsiteOAuthBounceUri())
      }
      if (result.error) return { error: result.error }
      if (result.rejected) {
        return {
          error: `Supabase fell back to a website redirect (${result.rejected}). Add "${result.redirectTo}" to Auth → Redirect URLs.`,
        }
      }
      const authUrl = result.authUrl
      if (!authUrl) return { error: `Could not start ${provider} sign-in` }
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.location.assign(authUrl)
        return { error: null }
      }
      await openInAppBrowser(authUrl)
      return waitForOAuthSession()
    },
    [waitForOAuthSession],
  )

  const signInWithGoogle = useCallback(() => signInWithOAuth("google"), [signInWithOAuth])

  const signInWithApple = useCallback(async () => {
    if (Platform.OS === "web") {
      try {
        const { idToken, fullName } = await signInWithAppleWeb()
        const { error } = await supabase.auth.signInWithIdToken({ provider: "apple", token: idToken })
        if (error) return { error: error.message }
        if (fullName) {
          const parts = fullName.split(/\s+/).filter(Boolean)
          await supabase.auth.updateUser({
            data: {
              name: fullName,
              full_name: fullName,
              first_name: parts[0] ?? "",
              last_name: parts.slice(1).join(" "),
            },
          })
        }
        return { error: null }
      } catch (e) {
        if (isAppleWebSignInCanceled(e)) return { error: null }
        return { error: e instanceof Error ? e.message : "Unable to continue with Apple" }
      }
    }
    if (Platform.OS === "ios") {
      try {
        const AppleAuthentication = await import("expo-apple-authentication")
        const available = await AppleAuthentication.isAvailableAsync()
        if (!available) return signInWithOAuth("apple")
        const credential = await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
        })
        if (!credential.identityToken) return { error: "Apple sign-in did not return a token" }
        const { error } = await supabase.auth.signInWithIdToken({
          provider: "apple",
          token: credential.identityToken,
        })
        if (error) return { error: error.message }
        const givenName = credential.fullName?.givenName ?? ""
        const familyName = credential.fullName?.familyName ?? ""
        const name = [givenName, familyName].filter(Boolean).join(" ")
        if (name) {
          await supabase.auth.updateUser({
            data: { name, full_name: name, first_name: givenName, last_name: familyName },
          })
        }
        return { error: null }
      } catch (e: unknown) {
        const err = e as { code?: string }
        if (err?.code === "ERR_REQUEST_CANCELED") return { error: null }
        return { error: e instanceof Error ? e.message : "Unable to continue with Apple" }
      }
    }
    return signInWithOAuth("apple")
  }, [signInWithOAuth])

  const startEmailSignIn = useCallback(async (email: string, password: string) => {
    const trimmed = email.trim()
    try {
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed, password }),
      })
      if (res.status === 423) return { error: "locked", locked: true }
      if (res.status === 401) return { error: "invalid" }
      if (res.status === 403) {
        const body = (await res.json().catch(() => ({}))) as { code?: string }
        if (body.code === "email_not_confirmed") {
          // Signed up but never entered the code: send a fresh one and finish the sign-up step instead.
          await supabase.auth.resend({ type: "signup", email: trimmed })
          return { error: "unconfirmed" }
        }
        return { error: "suspended" }
      }
      if (!res.ok) return { error: "failed" }
      const { error } = await supabase.auth.signInWithOtp({ email: trimmed, options: { shouldCreateUser: false } })
      if (error) {
        console.warn("signInWithOtp:", error.message, error.code ?? "", error.status ?? "")
        return { error: `code:${error.message}` }
      }
      return { error: null }
    } catch {
      return { error: "failed" }
    }
  }, [])

  const verifyEmailCode = useCallback(async (email: string, code: string, kind: EmailCodeKind) => {
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code, type: kind === "signup" ? "signup" : "email" })
    return { error: error ? error.message : null }
  }, [])

  const resendEmailCode = useCallback(async (email: string, kind: EmailCodeKind) => {
    const { error } =
      kind === "signup"
        ? await supabase.auth.resend({ type: "signup", email: email.trim() })
        : await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: false } })
    return { error: error ? error.message : null }
  }, [])

  const signUp = useCallback(async (email: string, password: string, fullName: string) => {
    const check = await apiFetch("/api/auth/check-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    })
    if (check.ok) {
      const body = (await check.json()) as { exists?: boolean }
      if (body.exists) return { error: "An account with this email already exists", signedIn: false }
    }
    const name = fullName.trim()
    const parts = name.split(/\s+/).filter(Boolean)
    const firstName = parts[0] ?? ""
    const lastName = parts.slice(1).join(" ")
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { name, full_name: name, first_name: firstName, last_name: lastName } },
    })
    return { error: error?.message ?? null, signedIn: Boolean(data?.session) }
  }, [])

  const signOut = useCallback(async () => {
    await unregisterPush()
    await clearMyCommunities()
    await supabase.auth.signOut()
  }, [])

  const unlockPin = useCallback(() => setPinUnlocked(true), [])

  // An app lock that stays open for hours is no lock: ask for the PIN again after a minute in the background.
  useEffect(() => {
    if (!user) return
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background" || state === "inactive") {
        if (backgroundedAt.current == null) backgroundedAt.current = Date.now()
        return
      }
      const left = backgroundedAt.current
      backgroundedAt.current = null
      if (left != null && Date.now() - left > RELOCK_AFTER_MS) {
        void hasPin(user.id).then((locked) => {
          if (locked) setPinUnlocked(false)
        })
      }
    })
    return () => sub.remove()
  }, [user])

  const refreshProfile = useCallback(async () => {
    if (!user) return
    const { data } = await supabase.from("users").select("*").eq("id", user.id).maybeSingle()
    if (data) setProfile(data as Profile)
  }, [user])

  const value = useMemo(
    () => ({
      user,
      profile,
      loading,
      pinUnlocked,
      unlockPin,
      signIn,
      startEmailSignIn,
      verifyEmailCode,
      resendEmailCode,
      signInWithGoogle,
      signInWithApple,
      signUp,
      signOut,
      refreshProfile,
    }),
    [
      user,
      profile,
      loading,
      pinUnlocked,
      unlockPin,
      signIn,
      startEmailSignIn,
      verifyEmailCode,
      resendEmailCode,
      signInWithGoogle,
      signInWithApple,
      signUp,
      signOut,
      refreshProfile,
    ],
  )

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error("useAuth must be used within AuthProvider")
  return ctx
}
