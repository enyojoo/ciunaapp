import { useEffect, useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { Field } from "@/components/field"
import { useToast } from "@/components/toast-provider"
import { Banner, Button, Sheet } from "@/components/ui"
import { useAuth } from "@/lib/auth-context"
import { authJson } from "@/lib/social-api"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useRevalidateOnForeground } from "@/lib/use-revalidate-on-foreground"
import { colors, space, type as typeSize } from "@/lib/theme"

type EmailState = { email: string; pending: { newEmail: string; requestedAt: string } | null }

/** The sign-in email and any change still waiting to be confirmed. `available` is false until the API can say. */
export function useEmailChange() {
  const { profile, refreshProfile } = useAuth()
  const [state, setState] = useState<EmailState | null>(null)
  const [reload, setReload] = useState(0)
  const again = () => setReload((n) => n + 1)
  useFocusRevalidate(again)
  useRevalidateOnForeground(again)

  useEffect(() => {
    if (!profile?.id) return
    let on = true
    authJson<EmailState>("/api/account/email")
      .then((d) => {
        if (!on) return
        setState(d)
        // Confirmed since we last looked: pick up the new address everywhere.
        if (d.email && profile.email && d.email.toLowerCase() !== profile.email.toLowerCase()) void refreshProfile()
      })
      .catch(() => undefined)
    return () => {
      on = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- refreshProfile is not stable
  }, [profile?.id, profile?.email, reload])

  return {
    available: Boolean(state),
    pending: state?.pending ?? null,
    started: (pending: EmailState["pending"]) => setState((s) => (s ? { ...s, pending } : s)),
  }
}

export function PendingEmailBanner({ email }: { email: string }) {
  const { t } = useTranslation("app")
  return <Banner tone="warning" title={t("emailChange.pendingTitle")} body={t("emailChange.pendingBody", { email })} />
}

export function ChangeEmailSheet({ open, current, onClose, onStarted }: { open: boolean; current: string; onClose: () => void; onStarted: (p: EmailState["pending"]) => void }) {
  const { t } = useTranslation("app")
  const { showError, showSuccess } = useToast()
  const [email, setEmail] = useState("")
  const [error, setError] = useState("")
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (open) {
      setEmail("")
      setError("")
    }
  }, [open])

  const submit = async () => {
    const next = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) return setError(t("emailChange.errors.EMAIL_INVALID"))
    if (next.toLowerCase() === current.toLowerCase()) return setError(t("emailChange.errors.EMAIL_UNCHANGED"))
    setBusy(true)
    setError("")
    try {
      const res = await authJson<{ pending: EmailState["pending"] }>("/api/account/email", { method: "POST", body: { newEmail: next } })
      onStarted(res.pending)
      onClose()
      showSuccess(t("emailChange.sent"))
    } catch (e) {
      const code = (e as { code?: string }).code || ""
      const text = t(`emailChange.errors.${code}`, { defaultValue: t("emailChange.errors.generic") })
      if (code.startsWith("EMAIL_")) setError(text)
      else showError(text)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Sheet open={open} title={t("emailChange.title")} onClose={onClose} footer={<Button size="lg" label={t("emailChange.submit")} busy={busy} onPress={() => void submit()} />}>
      <View style={styles.wrap}>
        <Text style={styles.lead}>{t("emailChange.lead", { email: current })}</Text>
        <Field
          label={t("emailChange.newEmail")}
          value={email}
          onChangeText={(v) => {
            setEmail(v)
            setError("")
          }}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          error={error || undefined}
          onSubmitEditing={() => void submit()}
        />
      </View>
    </Sheet>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: space.md },
  lead: { fontSize: typeSize.body, lineHeight: 22, color: colors.muted },
})
