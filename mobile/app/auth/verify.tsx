import { useEffect, useRef, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { AuthFrame, AuthSubtitle, AuthTitle, AuthTopBar } from "@/components/auth-chrome"
import { PrimaryButton } from "@/components/primary-button"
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
  const { showInfo } = useToast()
  const { user, verifyEmailCode, resendEmailCode } = useAuth()
  const params = useLocalSearchParams<{ email?: string; kind?: string }>()
  const email = String(params.email ?? "")
  const kind: EmailCodeKind = params.kind === "signup" ? "signup" : "login"
  const [code, setCode] = useState("")
  const [codeError, setCodeError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  /** The code was accepted: stay here, showing progress, until the session arrives, instead of bouncing through Login. */
  const [done, setDone] = useState(false)
  const [cooldown, setCooldown] = useState(RESEND_SECONDS)
  const checking = useRef(false)

  useEffect(() => {
    if (cooldown <= 0) return
    const id = setTimeout(() => setCooldown((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [cooldown])

  useEffect(() => {
    if (user) router.replace("/")
    else if (!email && !done) router.replace("/auth/login")
  }, [done, email, router, user])

  // Safety net: the code was accepted but the session did not arrive. Let the root route decide.
  useEffect(() => {
    if (!done) return
    const id = setTimeout(() => router.replace("/"), 10000)
    return () => clearTimeout(id)
  }, [done, router])

  const onVerify = async (digits: string) => {
    if (digits.length !== 6 || checking.current || done || !email) return
    checking.current = true
    setBusy(true)
    const { error } = await verifyEmailCode(email, digits, kind)
    checking.current = false
    setBusy(false)
    if (error) {
      setCode("")
      setCodeError(t("auth.invalidOtp", { defaultValue: "That code is not right or has expired. Check it or ask for a new one." }))
      return
    }
    // No navigation here: the session lands a moment later and the effect above moves to Home. Going to "/" now would
    // hit the signed-out redirect and flash the Login screen first.
    setDone(true)
  }

  const onResend = async () => {
    if (cooldown > 0 || busy || done) return
    const { error } = await resendEmailCode(email, kind)
    if (error) {
      setCodeError(t("auth.genericError", { defaultValue: "Something went wrong. Try again." }))
      return
    }
    setCode("")
    setCodeError(null)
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
        <OtpCodeInput accessibilityLabel={t("auth.otpAria", { defaultValue: "Verification code" })} value={code} onChange={(v) => { setCode(v); if (v) setCodeError(null) }} error={codeError} onComplete={(d) => void onVerify(d)} autoFocus disabled={busy || done} />
        <View style={styles.cta}>
          <PrimaryButton
            size="lg"
            label={busy || done ? t("auth.checkingCode", { defaultValue: "Checking code…" }) : t("auth.verify", { defaultValue: "Verify" })}
            onPress={() => void onVerify(code)}
            busy={busy || done}
            disabled={code.length !== 6 && !(busy || done)}
          />
        </View>
        <Pressable onPress={() => void onResend()} disabled={cooldown > 0 || busy || done} style={styles.resend} accessibilityRole="button">
          <Text style={[styles.resendText, (cooldown > 0 || busy || done) && styles.resendMuted]}>
            {cooldown > 0 ? t("auth.resendIn", { time: mmss, defaultValue: "Resend code in {{time}}" }) : t("auth.resendCode", { defaultValue: "Resend code" })}
          </Text>
        </Pressable>
      </View>
    </AuthFrame>
  )
}

const styles = StyleSheet.create({
  form: { width: "100%", maxWidth: 448, alignSelf: "center", marginTop: 8 },
  cta: { marginTop: 20 },
  resend: { alignItems: "center", paddingVertical: 12, minHeight: 48 },
  resendText: { fontSize: typeSize.meta, fontWeight: "600", color: colors.primary },
  resendMuted: { color: colors.muted },
})
