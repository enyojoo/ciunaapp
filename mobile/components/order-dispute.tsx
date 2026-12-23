import { useEffect, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { Field } from "@/components/field"
import { useToast } from "@/components/toast-provider"
import { Badge, Button, DesignIcon, IconWell, ListGroup, ListRow, Sheet, type BadgeTone } from "@/components/ui"
import { authJson } from "@/lib/social-api"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { colors, radius, space, type as typeSize } from "@/lib/theme"

type Dispute = { id: string; reason: string; message: string; status: "open" | "under_review" | "resolved" | "rejected"; resolution: string | null; created_at: string }
type State = { available: boolean; canDispute: boolean; deadline: string | null; dispute: Dispute | null }

const GOODS = ["not_received", "not_as_described", "damaged", "wrong_item", "other"]
const SERVICES = ["service_not_provided", "not_as_described", "other"]
const TONE: Record<Dispute["status"], BadgeTone> = { open: "warning", under_review: "warning", resolved: "success", rejected: "neutral" }

/**
 * A customer's dispute on an order or booking: its status once raised, and the way to raise one while the window is
 * open. Renders nothing when disputes are not switched on or cannot be read.
 */
export function OrderDisputeCard({ orderId, line, state: orderState }: { orderId: string; line: string; state: string }) {
  const { t, i18n } = useTranslation("app")
  const { showError, showSuccess } = useToast()
  const [state, setState] = useState<State | null>(null)
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState("")
  const [message, setMessage] = useState("")
  const [tried, setTried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [reload, setReload] = useState(0)
  useFocusRevalidate(() => setReload((n) => n + 1))

  useEffect(() => {
    let on = true
    authJson<State>(`/api/hub/orders/${orderId}/dispute`)
      .then((d) => on && setState(d))
      .catch(() => undefined)
    return () => {
      on = false
    }
  }, [orderId, orderState, reload])

  if (!state?.available || (!state.dispute && !state.canDispute)) return null
  const date = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { dateStyle: "medium" })
  const messageOk = message.trim().length >= 5
  const d = state.dispute

  const submit = async () => {
    setTried(true)
    if (!reason || !messageOk) return
    setBusy(true)
    try {
      await authJson(`/api/hub/orders/${orderId}/dispute`, { method: "POST", body: { reason, message: message.trim() } })
      setOpen(false)
      setMessage("")
      setReason("")
      showSuccess(t("dispute.sent"))
      setReload((n) => n + 1)
    } catch (e) {
      showError(t(`dispute.errors.${(e as { code?: string }).code}`, { defaultValue: t("dispute.errors.generic") }))
      setReload((n) => n + 1)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {d ? (
        <View style={styles.card}>
          <View style={styles.head}>
            <Text style={styles.title} accessibilityRole="header">
              {t("dispute.title")}
            </Text>
            <Badge label={t(`dispute.status.${d.status}`, { defaultValue: d.status })} tone={TONE[d.status] ?? "neutral"} />
          </View>
          <Text style={styles.reason}>{t(`dispute.reasons.${d.reason}`, { defaultValue: d.reason })}</Text>
          <Text style={styles.body}>{d.message}</Text>
          <Text style={styles.meta}>{t("dispute.raisedOn", { date: date(d.created_at) })}</Text>
          {d.resolution ? (
            <View style={styles.answer}>
              <Text style={styles.answerTitle}>{t("dispute.answer")}</Text>
              <Text style={styles.body}>{d.resolution}</Text>
            </View>
          ) : d.status === "open" || d.status === "under_review" ? (
            <Text style={styles.meta}>{t("dispute.waiting")}</Text>
          ) : null}
        </View>
      ) : null}

      {state.canDispute ? (
        <ListGroup>
          <ListRow
            title={t("dispute.open")}
            subtitle={state.deadline ? t("dispute.until", { date: date(state.deadline) }) : t("dispute.hint")}
            leading={
              <IconWell tone="warning">
                <DesignIcon name="support" size={18} color={colors.warningText} />
              </IconWell>
            }
            onPress={() => {
              setTried(false)
              setOpen(true)
            }}
          />
        </ListGroup>
      ) : null}

      <Sheet open={open} title={t("dispute.open")} onClose={() => setOpen(false)} size="tall" footer={<Button size="lg" label={t("dispute.submit")} busy={busy} onPress={() => void submit()} />}>
        <Text style={styles.lead}>{t("dispute.lead")}</Text>
        <View accessibilityRole="radiogroup" style={styles.reasons}>
          {(line === "experts" ? SERVICES : GOODS).map((r) => (
            <Pressable key={r} onPress={() => setReason(r)} accessibilityRole="radio" accessibilityState={{ checked: reason === r }} style={[styles.choice, reason === r && styles.choiceOn]}>
              <Text style={[styles.choiceText, reason === r && styles.choiceTextOn]}>{t(`dispute.reasons.${r}`)}</Text>
            </Pressable>
          ))}
        </View>
        {tried && !reason ? <Text style={styles.error}>{t("dispute.errors.DISPUTE_REASON_REQUIRED")}</Text> : null}
        <Field label={t("dispute.what")} value={message} onChangeText={setMessage} multiline maxLength={2000} error={tried && !messageOk ? t("dispute.errors.DISPUTE_MESSAGE_REQUIRED") : undefined} />
      </Sheet>
    </>
  )
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.surface, borderRadius: radius.card, padding: space.lg, gap: space.sm },
  head: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  title: { fontSize: typeSize.headline, fontWeight: "700", color: colors.text },
  reason: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  body: { fontSize: typeSize.body, lineHeight: 22, color: colors.text },
  meta: { fontSize: typeSize.meta, color: colors.muted },
  answer: { gap: 4, padding: space.md, borderRadius: radius.row, backgroundColor: colors.neutralSurface },
  answerTitle: { fontSize: typeSize.meta, fontWeight: "700", color: colors.text },
  lead: { fontSize: typeSize.meta, lineHeight: 18, color: colors.muted, marginBottom: space.md },
  reasons: { gap: space.sm, marginBottom: space.lg },
  choice: { minHeight: space.tap, justifyContent: "center", paddingHorizontal: 14, paddingVertical: space.sm, borderRadius: radius.row, borderWidth: 1, borderColor: colors.inputEdge, backgroundColor: colors.surface },
  choiceOn: { backgroundColor: colors.selected, borderColor: colors.selected },
  choiceText: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  choiceTextOn: { color: colors.onSelected },
  error: { fontSize: typeSize.meta, color: colors.dangerText, marginTop: -8, marginBottom: space.md },
})
