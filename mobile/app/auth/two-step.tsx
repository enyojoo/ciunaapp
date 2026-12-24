import { useState } from "react"
import { StyleSheet, View } from "react-native"
import { Redirect, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { AuthFrame, AuthSubtitle, AuthTitle } from "@/components/auth-chrome"
import { OtpCodeInput } from "@/components/otp-code-input"
import { PrimaryButton } from "@/components/primary-button"
import { Button } from "@/components/ui/button"
import { useAuth } from "@/lib/auth-context"
import { verifyAuthenticatorCode } from "@/lib/two-step"

/** The authenticator code, for accounts that turned on two-step sign-in. */
export default function TwoStepScreen() {
  const { t } = useTranslation("app")
  const router = useRouter()
  const { user, loading, signOut } = useAuth()
  const [code, setCode] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (!loading && !user) return <Redirect href="/auth/login" />

  const submit = async (value: string) => {
    if (busy || value.length !== 6) return
    setBusy(true)
    setError(null)
    if (await verifyAuthenticatorCode(value)) {
      router.replace("/")
      return
    }
    setBusy(false)
    setCode("")
    setError(t("auth.twoStepWrong", { defaultValue: "That code did not work. Enter the newest one." }))
  }

  return (
    <AuthFrame footer={<PrimaryButton size="lg" label={t("auth.verify", { defaultValue: "Verify" })} busy={busy} disabled={code.length !== 6} onPress={() => void submit(code)} />}>
      <AuthTitle compact>{t("auth.twoStepTitle", { defaultValue: "Enter your authenticator code" })}</AuthTitle>
      <AuthSubtitle>{t("auth.twoStepBody", { defaultValue: "Two-step sign-in is on for your account. Open your authenticator app and type the 6-digit code." })}</AuthSubtitle>
      <View style={styles.form}>
        <OtpCodeInput accessibilityLabel={t("auth.otpAria", { defaultValue: "Verification code" })} value={code} onChange={(v) => { setCode(v); if (v) setError(null) }} error={error} onComplete={(d) => void submit(d)} autoFocus disabled={busy} />
        <Button variant="secondary" label={t("auth.twoStepSignOut", { defaultValue: "Sign out" })} onPress={() => void signOut()} />
      </View>
    </AuthFrame>
  )
}

const styles = StyleSheet.create({
  form: { width: "100%", maxWidth: 448, alignSelf: "center", marginTop: 8, gap: 16 },
})
