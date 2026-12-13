import { AuthFrame } from "@/components/auth-chrome"
import { useEffect, useMemo, useState } from "react"
import { ScrollView, StyleSheet, View } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { AuthSubtitle, AuthTitle, AuthTopBar, PasswordEye, useAuthBack } from "@/components/auth-chrome"
import { Field } from "@/components/field"
import { Icon } from "@/components/ui/icon"
import { PrimaryButton } from "@/components/primary-button"
import { useToast } from "@/components/toast-provider"
import { apiFetch } from "@/lib/api"
import { colors } from "@/lib/theme"
import { takeResetSession } from "@/lib/reset-session"

export default function ResetPasswordScreen() {
  const { t } = useTranslation("app")
  const router = useRouter()
  const onBack = useAuthBack()
  const { showError, showSuccess } = useToast()
  const session = useMemo(() => takeResetSession(), [])
  const [password, setPassword] = useState("")
  const [confirm, setConfirm] = useState("")
  const [show, setShow] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (session) return
    showError(t("auth.invalidResetLink", { defaultValue: "Invalid or expired reset link. Please request a new password reset." }))
  }, [session, showError, t])

  const [fieldError, setFieldError] = useState<{ field: "password" | "confirm"; text: string } | null>(null)

  const onSubmit = async () => {
    if (!session) return
    if (!password || !confirm) {
      showError(t("auth.fillAllFields", { defaultValue: "Please fill in all fields" }))
      return
    }
    // Errors sit under the field they are about, and say how to fix it.
    if (password.length < 8) {
      setFieldError({ field: "password", text: t("auth.passwordMinLength", { defaultValue: "Password must be at least 8 characters long" }) })
      return
    }
    if (password !== confirm) {
      setFieldError({ field: "confirm", text: t("auth.passwordMismatch", { defaultValue: "Passwords do not match" }) })
      return
    }
    setFieldError(null)
    setBusy(true)
    try {
      const res = await apiFetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: session.resetToken, email: session.email, newPassword: password }),
      })
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { error?: string }
        showError(body.error || t("auth.resetPasswordFailed", { defaultValue: "Failed to reset password" }))
        return
      }
      showSuccess(t("auth.resetSuccessRedirect", { defaultValue: "Your password has been successfully updated" }))
      setTimeout(() => router.replace("/auth/login"), 500)
    } catch {
      showError(t("auth.genericError", { defaultValue: "Network error. Please check your connection and try again." }))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthFrame footer={session ? <>
          <PrimaryButton
            size="lg"
            label={busy ? t("auth.resetting", { defaultValue: "Resetting..." }) : t("auth.updatePassword", { defaultValue: "Update password" })}
            onPress={() => void onSubmit()}
            busy={busy}
          />
</> : null}>
      <AuthTopBar onBack={onBack} />
      <AuthTitle compact>{t("auth.resetPasswordTitle", { defaultValue: "Reset Password" })}</AuthTitle>
      <AuthSubtitle>
        {session
          ? t("auth.resetPasswordDesc", { defaultValue: "Enter your new password below" })
          : t("auth.invalidResetLink", { defaultValue: "Invalid or expired reset link. Please request a new password reset." })}
      </AuthSubtitle>
      <View style={styles.form}>
        {session ? (
          <>
            <Field
              label={t("auth.newPassword", { defaultValue: "New Password" })}
              leading={<Icon name="lock" size={16} color={colors.muted} />}
              hint={t("auth.passwordRuleLength", { count: 8, defaultValue: "At least {{count}} characters" })}
              secureTextEntry={!show}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password-new"
              textContentType="newPassword"
              value={password}
              error={fieldError?.field === "password" ? fieldError.text : undefined}
              onChangeText={(v) => { setPassword(v); setFieldError(null) }}
              returnKeyType="next"
              trailing={<PasswordEye show={show} onToggle={() => setShow((s) => !s)} />}
            />
            <Field
              label={t("auth.confirmPassword", { defaultValue: "Confirm password" })}
              leading={<Icon name="lock" size={16} color={colors.muted} />}
              secureTextEntry={!showConfirm}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="password-new"
              textContentType="newPassword"
              value={confirm}
              error={fieldError?.field === "confirm" ? fieldError.text : undefined}
              onChangeText={(v) => { setConfirm(v); setFieldError(null) }}
              returnKeyType="done"
              onSubmitEditing={() => void onSubmit()}
              trailing={<PasswordEye show={showConfirm} onToggle={() => setShowConfirm((s) => !s)} />}
            />
          </>
        ) : (
          <PrimaryButton
            size="lg"
            label={t("auth.forgotPasswordTitle", { defaultValue: "Forgot Password" })}
            onPress={() => router.replace("/auth/forgot-password")}
          />
        )}
      </View>
      </AuthFrame>
  )
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  content: { flexGrow: 1, paddingTop: 8, paddingHorizontal: 16, paddingBottom: 24 },
  form: { width: "100%", maxWidth: 448, alignSelf: "center", marginTop: 16 },
})
