import { useRouter } from "expo-router"
import { useState } from "react"
import { ScrollView, StyleSheet, Text, View } from "react-native"
import { Check, Circle } from "lucide-react-native"
import { useTranslation } from "react-i18next"
import { AuthTitle, AuthTopBar, PasswordEye, SocialAuth, AuthNotice, useAuthBack } from "@/components/auth-chrome"
import { Field } from "@/components/field"
import { PrimaryButton } from "@/components/primary-button"
import { Screen } from "@/components/screen"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { useToast } from "@/components/toast-provider"
import { useAuth } from "@/lib/auth-context"
import { useExternalLink } from "@/lib/external-link"
import { supabase } from "@/lib/supabase"
import { colors, type as typeSize } from "@/lib/theme"

const MIN_PASSWORD = 8
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export default function RegisterScreen() {
  const { t } = useTranslation("app")
  const { signUp, signInWithGoogle, signInWithApple } = useAuth()
  const { showError } = useToast()
  const { openLink } = useExternalLink()
  const router = useRouter()
  const goBack = useAuthBack()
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
    const { error: err } = await signUp(trimmedEmail, password, fullName)
    setBusy(false)
    if (err) setNotice(err)
    else router.replace("/auth/login")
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
    <Screen keyboard>
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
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
          <View style={styles.rule} accessibilityLiveRegion="polite">
            {password.length >= MIN_PASSWORD ? <Check size={14} color={colors.successText} strokeWidth={2.6} /> : <Circle size={14} color={colors.subtle} strokeWidth={2} />}
            <Text style={[styles.ruleText, password.length >= MIN_PASSWORD && styles.ruleOk]}>
              {t("auth.passwordRuleLength", { count: MIN_PASSWORD, defaultValue: "At least {{count}} characters" })}
            </Text>
          </View>
        </View>
      </ScrollView>
      <StickyActionBar>
        <Text style={styles.terms}>
          {t("auth.termsPrefix", { defaultValue: "By creating an account you agree to our" })}{" "}
          <Text
            style={styles.termsLink}
            onPress={() => void openLink("https://www.ciuna.com/terms", t("auth.termsLink", { defaultValue: "Terms" }))}
          >
            {t("auth.termsLink", { defaultValue: "Terms" })}
          </Text>{" "}
          {t("auth.termsAnd", { defaultValue: "and" })}{" "}
          <Text
            style={styles.termsLink}
            onPress={() => void openLink("https://www.ciuna.com/privacy", t("auth.privacyLink", { defaultValue: "Privacy Policy" }))}
          >
            {t("auth.privacyLink", { defaultValue: "Privacy Policy" })}
          </Text>
          .
        </Text>
        <PrimaryButton
          size="lg"
          label={busy ? t("auth.creatingAccount", { defaultValue: "Creating account…" }) : t("auth.createAccount", { defaultValue: "Create account" })}
          onPress={() => void onSubmit()}
          busy={busy}
        />
      </StickyActionBar>
    </Screen>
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
