import { useEffect, useRef, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { AuthFrame, AuthSubtitle, AuthTitle, AuthTopBar } from "@/components/auth-chrome"
import { OtpCodeInput } from "@/components/otp-code-input"
import { useToast } from "@/components/toast-provider"
import { useAuth, type EmailCodeKind } from "@/lib/auth-context"
import { colors, type as typeSize } from "@/lib/theme"

const RESEND_SECONDS = 60

/**
 * Step two of email sign-in and sign-up: the 6-digit code sent to the person's email. Checked as soon as the sixth
 * digit is entered. A good code signs the person in and the root route takes them to Home.
 */
export default function VerifyEmailScreen() {
  const { t } = useTranslation("app")
  const router = useRouter()
  const { showError, showInfo } = useToast()
  const { user, verifyEmailCode, resendEmailCode } = useAuth()
  const params = useLocalSearchParams<{ email?: string; kind?: string }>()
  const email = String(params.email ?? "")
  const kind: EmailCodeKind = params.kind === "signup" ? "signup" : "login"
  const [code, setCode] = useState("")
  const [busy, setBusy] = useState(false)
  const [cooldown, setCooldown] = useState(RESEND_SECONDS)
  const checking = useRef(false)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  useEffect(() => {
    if (user) router.replace("/")
    else if (!email) router.replace("/auth/login")
  }, [email, router, user])

  const onVerify = async (digits: string) => {
    if (digits.length !== 6 || checking.current || !email) return
    checking.current = true
    setBusy(true)
    const { error } = await verifyEmailCode(email, digits, kind)
    checking.current = false
    setBusy(false)
    if (error) {
      setCode("")
      showError(t("auth.invalidOtp", { defaultValue: "That code is not right or has expired. Check it or ask for a new one." }))
      return
    }
    router.replace("/")
  }

  const onResend = async () => {
    if (cooldown > 0 || busy) return
    const { error } = await resendEmailCode(email, kind)
    if (error) {
      showError(t("auth.genericError", { defaultValue: "Something went wrong. Try again." }))
      return
    }
    setCode("")
    setCooldown(RESEND_SECONDS)
    showInfo(t("auth.newCodeSent", { defaultValue: "New code sent to your email." }))
  }

  const mmss = `${Math.floor(cooldown / 60)}:${String(cooldown % 60).padStart(2, "0")}`

  return (
    <AuthFrame>
      <AuthTopBar />
      <AuthTitle compact>{t("auth.enterCodeTitle", { defaultValue: "Enter the code" })}</AuthTitle>
      <AuthSubtitle>{t("auth.codeSentTo", { email, defaultValue: "We sent it to {{email}}." })}</AuthSubtitle>
      <View style={styles.form}>
        <OtpCodeInput accessibilityLabel={t("auth.otpAria", { defaultValue: "Verification code" })} value={code} onChange={setCode} onComplete={(d) => void onVerify(d)} autoFocus disabled={busy} />
        <Pressable onPress={() => void onResend()} disabled={cooldown > 0 || busy} style={styles.resend} accessibilityRole="button">
          <Text style={[styles.resendText, (cooldown > 0 || busy) && styles.resendMuted]}>
            {cooldown > 0 ? t("auth.resendIn", { time: mmss, defaultValue: "Resend code in {{time}}" }) : t("auth.resendCode", { defaultValue: "Resend code" })}
          </Text>
        </Pressable>
      </View>
    </AuthFrame>
  )
}

const styles = StyleSheet.create({
  form: { width: "100%", maxWidth: 448, alignSelf: "center", marginTop: 8 },
  resend: { alignItems: "center", paddingVertical: 12, minHeight: 48 },
  resendText: { fontSize: typeSize.meta, fontWeight: "600", color: colors.primary },
  resendMuted: { color: colors.muted },
})
