import { AuthFrame } from "@/components/auth-chrome"
import { useRouter } from "expo-router"
import { useState } from "react"
import { ScrollView, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { AuthFooter, AuthTitle, AuthTopBar, PasswordEye, SocialAuth, AuthNotice } from "@/components/auth-chrome"
import { Field } from "@/components/field"
import { Icon } from "@/components/ui/icon"
import { PrimaryButton } from "@/components/primary-button"
import { useToast } from "@/components/toast-provider"
import { useAuth } from "@/lib/auth-context"
import { useExternalLink } from "@/lib/external-link"
import { LEGAL_URLS } from "@/lib/legal-links"
import { supabase } from "@/lib/supabase"
import { colors, type as typeSize } from "@/lib/theme"

const MIN_PASSWORD = 8
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function RegisterScreen() {
  const { t } = useTranslation("app")
  const { signUp, signInWithGoogle, signInWithApple } = useAuth()
  const { showError, showSuccess } = useToast()
  const { openLink } = useExternalLink()
  const router = useRouter()
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/auth/login"))
  const [fullName, setFullName] = useState("")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [passwordError, setPasswordError] = useState<string | null>(null)

  const onSubmit = async () => {
    const trimmedEmail = email.trim()
    if (!fullName.trim() || !trimmedEmail || !password) {
      setNotice(t("auth.fillAllFields", { defaultValue: "Please fill in all fields" }))
      return
    }
    if (password.length < MIN_PASSWORD) {
      setPasswordError(t("auth.passwordMinLength", { count: MIN_PASSWORD, defaultValue: "Password must be at least {{count}} characters long" }))
      return
    }
    if (!EMAIL_RE.test(trimmedEmail)) {
      setNotice(t("auth.enterEmailAddress", { defaultValue: "Please enter a valid email address" }))
      return
    }
    setNotice(null)
    setBusy(true)
    const { error: err, signedIn } = await signUp(trimmedEmail, password, fullName)
    setBusy(false)
    if (err) {
      setNotice(err)
      return
    }
    if (signedIn) {
      // The session is already live: go to the app (the root route sends a new account to Home).
      router.replace("/")
      return
    }
    showSuccess(t("auth.confirmEmailSent", { email: trimmedEmail, defaultValue: "Account created. Confirm your email at {{email}}, then sign in." }))
    router.replace("/auth/login")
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
    <AuthFrame footer={<>
        <Text style={styles.terms}>
          {t("auth.termsPrefix", { defaultValue: "By continuing you accept the" })}{" "}
          <Text
            style={styles.termsLink}
            accessibilityRole="link"
            onPress={() => void openLink(LEGAL_URLS.terms, t("auth.termsLink", { defaultValue: "Terms" }))}
          >
            {t("auth.termsLink", { defaultValue: "Terms" })}
          </Text>
          .
        </Text>
        <PrimaryButton
          size="lg"
          label={busy ? t("auth.creatingAccount", { defaultValue: "Creating account…" }) : t("auth.createAccount", { defaultValue: "Create account" })}
          onPress={() => void onSubmit()}
          busy={busy}
        />
        <AuthFooter
          replace
          tight
          prompt={t("auth.alreadyHaveAccount", { defaultValue: "Already have an account?" })}
          action={t("auth.signInLink", { defaultValue: "Sign in" })}
          href="/auth/login"
        />
</>}>
        <AuthTopBar onBack={goBack} />
        <AuthTitle>{t("auth.createAccountTitle", { defaultValue: "Create your account" })}</AuthTitle>
        <View style={styles.form}>
          <SocialAuth
            appleLabel={t("auth.signUpApple", { defaultValue: "Sign up with Apple" })}
            googleLabel={t("auth.signUpGoogle", { defaultValue: "Sign up with Google" })}
            orLabel={t("auth.or", { defaultValue: "or" })}
            onApple={() => void onSocial(signInWithApple)}
            onGoogle={() => void onSocial(signInWithGoogle)}
            disabled={busy}
          />
          {notice ? <AuthNotice tone="error" text={notice} /> : null}
          <Field
            label={t("auth.fullName", { defaultValue: "Full name" })}
            value={fullName}
            onChangeText={(v) => {
              setFullName(v)
              setNotice(null)
            }}
            autoComplete="name"
            textContentType="name"
            autoCapitalize="words"
            placeholder={t("auth.fullNamePlaceholder", { defaultValue: "As in your passport" })}
            returnKeyType="next"
          />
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
          hint={t("auth.passwordRuleLength", { count: MIN_PASSWORD, defaultValue: "At least {{count}} characters" })}
          secureTextEntry={!show}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="password-new"
            textContentType="newPassword"
            placeholder={t("auth.createPasswordPlaceholder", { defaultValue: "Create a password" })}
            value={password}
            onChangeText={(v) => {
              setPassword(v)
              setNotice(null)
              setPasswordError(null)
            }}
            returnKeyType="go"
            onSubmitEditing={() => void onSubmit()}
            error={passwordError || undefined}
            trailing={<PasswordEye show={show} onToggle={() => setShow((s) => !s)} />}
          />
        </View>
      </AuthFrame>
  )
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingTop: 8, paddingHorizontal: 16, paddingBottom: 24 },
  form: { width: "100%", maxWidth: 448, alignSelf: "center" },
  terms: { fontSize: typeSize.meta, lineHeight: 20, color: colors.muted, textAlign: "center" },
  termsLink: { fontWeight: "600", color: colors.primaryText },
  rule: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: -6, marginBottom: 14 },
  ruleText: { fontSize: typeSize.meta, color: colors.muted },
  ruleOk: { color: colors.successText },
})
