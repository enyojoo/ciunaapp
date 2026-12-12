import { Link, useRouter } from "expo-router"
import { useEffect, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { AuthFooter, AuthNotice, AuthTitle, AuthTopBar, PasswordEye, SocialAuth, useAuthBack } from "@/components/auth-chrome"
import { Field } from "@/components/field"
import { Icon } from "@/components/ui/icon"
import { PrimaryButton } from "@/components/primary-button"
import { ScreenScroll } from "@/components/screen"
import { useToast } from "@/components/toast-provider"
import { apiFetch } from "@/lib/api"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase"
import { colors } from "@/lib/theme"

export default function LoginScreen() {
  const { t } = useTranslation("app")
  const { user, signIn, signInWithGoogle, signInWithApple } = useAuth()
  const { showError } = useToast()
  const router = useRouter()
  const goBack = useAuthBack()
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ tone: "error" | "warn"; text: string } | null>(null)

  useEffect(() => {
    if (user) router.replace("/")
  }, [router, user])

  const onSubmit = async () => {
    const trimmed = email.trim()
    if (!trimmed || !password) {
      setNotice({ tone: "error", text: t("auth.fillAllFields", { defaultValue: "Please fill in all fields" }) })
      return
    }
    setNotice(null)
    setBusy(true)
    try {
      try {
        const statusRes = await apiFetch("/api/auth/login-attempt/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: trimmed }),
        })
        if (statusRes.ok) {
          const lockBody = (await statusRes.json()) as { locked?: boolean; remainingMinutes?: number }
          if (lockBody.locked) {
            setNotice({
              tone: "warn",
              text: t("auth.accountTemporarilyLocked", {
                defaultValue: "Account locked. Try again in {{minutes}} minutes.",
                minutes: lockBody.remainingMinutes ?? 0,
              }),
            })
            return
          }
        }
      } catch {
        // Lock check is best-effort. CORS / offline must not block sign-in.
      }
      const { error: err } = await signIn(trimmed, password)
      if (err) {
        await apiFetch("/api/auth/login-attempt/failure", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: trimmed }),
        }).catch(() => {})
        setNotice({ tone: "error", text: friendlyLoginError(err, t("auth.invalidCredentials", { defaultValue: "Invalid email or password" })) })
        return
      }
      await apiFetch("/api/auth/login-attempt/success", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      }).catch(() => {})
      router.replace("/")
    } catch {
      setNotice({ tone: "error", text: t("auth.genericError", { defaultValue: "An unexpected error occurred" }) })
    } finally {
      setBusy(false)
    }
  }

  const onSocial = async (fn: () => Promise<{ error: string | null }>) => {
    setBusy(true)
    const { error: err } = await fn()
    setBusy(false)
    if (err) {
      showError(err)
      return
    }
    const { data } = await supabase.auth.getSession()
    if (data.session?.user) router.replace("/")
  }

  return (
    <ScreenScroll keyboard contentStyle={styles.content}>
      <AuthTopBar onBack={goBack} />
      <AuthTitle>{t("auth.welcomeBack", { defaultValue: "Welcome back" })}</AuthTitle>
      <View style={styles.form}>
        <SocialAuth
          appleLabel={t("auth.signInApple", { defaultValue: "Sign in with Apple" })}
          googleLabel={t("auth.signInGoogle", { defaultValue: "Sign in with Google" })}
          orLabel={t("auth.or", { defaultValue: "or" })}
          onApple={() => void onSocial(signInWithApple)}
          onGoogle={() => void onSocial(signInWithGoogle)}
          disabled={busy}
        />
        {notice && notice.tone === "warn" ? <AuthNotice tone="warn" text={notice.text} /> : null}
        <Field
          label={t("auth.email", { defaultValue: "Email" })}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="emailAddress"
          placeholder={t("auth.emailPlaceholder", { defaultValue: "you@example.com" })}
          value={email}
          onChangeText={(v) => {
            setEmail(v)
            setNotice(null)
          }}
          returnKeyType="next"
        />
        <Field
          label={t("auth.password", { defaultValue: "Password" })}
          leading={<Icon name="lock" size={16} color={colors.muted} />}
          secureTextEntry={!show}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="password"
          textContentType="password"
          placeholder={t("auth.passwordPlaceholder", { defaultValue: "Enter your password" })}
          value={password}
          onChangeText={(v) => {
            setPassword(v)
            setNotice(null)
          }}
          returnKeyType="done"
          onSubmitEditing={() => void onSubmit()}
          error={notice && notice.tone === "error" ? notice.text : undefined}
          trailing={<PasswordEye show={show} onToggle={() => setShow((s) => !s)} />}
        />
        <Link href="/auth/forgot-password" asChild>
          <Pressable hitSlop={8} style={styles.forgot} accessibilityRole="link">
            <Text style={styles.forgotText}>{t("auth.forgotPassword", { defaultValue: "Forgot password?" })}</Text>
          </Pressable>
        </Link>
        <PrimaryButton
          size="lg"
          label={busy ? t("auth.signingIn", { defaultValue: "Signing in…" }) : t("auth.signIn", { defaultValue: "Sign in" })}
          onPress={() => void onSubmit()}
          busy={busy}
          disabled={notice?.tone === "warn"}
        />
        <AuthFooter
          prompt={t("auth.newToCiuna", { defaultValue: "New to Ciuna?" })}
          action={t("auth.createAccountLink", { defaultValue: "Create an account" })}
          href="/auth/register"
        />
      </View>
    </ScreenScroll>
  )
}

function friendlyLoginError(err: string, fallback: string) {
  const lower = err.toLowerCase()
  if (
    lower.includes("invalid login") ||
    lower.includes("invalid email or password") ||
    lower.includes("invalid credentials")
  ) {
    return fallback
  }
  return err
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, paddingTop: 8, paddingHorizontal: 16 },
  form: { width: "100%", maxWidth: 448, alignSelf: "center" },
  forgot: { alignSelf: "flex-start", minHeight: 48, justifyContent: "center", marginBottom: 8 },
  forgotText: { fontSize: 15, lineHeight: 20, fontWeight: "600", color: colors.primaryText },
})
