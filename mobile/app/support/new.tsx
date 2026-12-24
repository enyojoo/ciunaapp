import { useState } from "react"
import { StyleSheet, Text, View } from "react-native"
import { useLocalSearchParams, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { AppTextInput } from "@/components/app-text-input"
import { FilterChips } from "@/components/filter-chips"
import { Button } from "@/components/ui/button"
import { Icon } from "@/components/ui/icon"
import { IconWell, ListGroup, ListRow } from "@/components/ui/list-row"
import { StickyActionBar } from "@/components/ui/sticky-action-bar"
import { ScreenScroll } from "@/components/screen"
import { supportErrorText } from "@/components/support-status"
import { PhotoStrip, useSupportPhotos } from "@/components/support-photos"
import { useAuth } from "@/lib/auth-context"
import { ApiError, authJson } from "@/lib/social-api"
import { useCachedQuery } from "@/lib/use-cached-query"
import { NARROW_COLUMN } from "@/lib/layout-metrics"
import type { CombinedTransaction } from "@/lib/types"
import { colors, radius, type as typeSize } from "@/lib/theme"

const TOPICS = ["order", "payment", "transfer", "account", "booking", "other"] as const
const MAX = 4000
/** What went wrong with an order. Picking one writes the subject, which the customer can still change. */
const PROBLEMS = ["not_arrived", "missing_or_wrong", "quality"] as const

export default function NewSupportRequestScreen() {
  const { t } = useTranslation("app")
  const router = useRouter()
  const { user } = useAuth()
  const params = useLocalSearchParams<{ topic?: string; subject?: string; orderId?: string; transactionId?: string }>()
  const startTopic = (TOPICS as readonly string[]).includes(String(params.topic)) ? (params.topic as (typeof TOPICS)[number]) : "order"
  const [topic, setTopic] = useState<(typeof TOPICS)[number]>(startTopic)
  const [orderId, setOrderId] = useState(/^[0-9a-f-]{36}$/i.test(String(params.orderId || "")) ? String(params.orderId) : "")
  const transferId = String(params.transactionId || "")
  const [subject, setSubject] = useState(String(params.subject || "").slice(0, 120))
  const [body, setBody] = useState("")
  const [problem, setProblem] = useState<(typeof PROBLEMS)[number] | "">("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const photos = useSupportPhotos()

  // The customer's recent marketplace orders, for the "related order" choice.
  const { data: orders } = useCachedQuery<{ id: string; label: string }[]>(
    user ? `ciuna_support_orders_${user.id}` : null,
    async () => {
      const res = await authJson<{ transactions?: CombinedTransaction[] }>("/api/transactions?type=all&limit=20")
      return (res.transactions || [])
        .filter((tx) => tx.marketplace_order?.id)
        .slice(0, 8)
        .map((tx) => ({
          id: String(tx.marketplace_order!.id),
          label: `${String(tx.transaction_id || "").slice(0, 8)} · ${String((tx.hub_snapshot as { productTitle?: string } | null)?.productTitle || tx.marketplace_order!.line)}`,
        }))
    },
    { ttlMs: 120_000 },
  )

  const chosenOrder = orderId ? (orders || []).find((o) => o.id === orderId) ?? null : null

  const send = async () => {
    if ([...subject.trim()].length < 3) return setError(t("support.req.err_SUBJECT"))
    if (!body.trim()) return setError(t("support.req.err_EMPTY"))
    setBusy(true)
    setError(null)
    try {
      const res = await authJson<{ id: string }>("/api/support/requests", {
        method: "POST",
        body: { topic, subject: subject.trim(), body: body.trim(), orderId: orderId || undefined, transactionId: transferId || undefined, attachmentIds: photos.ids.length ? photos.ids : undefined },
      })
      router.replace(`/support/${res.id}` as never)
    } catch (e) {
      setError(supportErrorText(t, e instanceof ApiError ? e.code : undefined))
    } finally {
      setBusy(false)
    }
  }

  return (
    <View style={{ flex: 1 }}>
    <ScreenScroll keyboard edges={["left", "right"]} contentStyle={{ ...NARROW_COLUMN, paddingBottom: 120 }}>
      {transferId ? (
        <ListGroup title={t("support.req.about", { defaultValue: "About" })}>
          <ListRow
            leading={
              <IconWell>
                <Icon name="send" size={18} color={colors.neutralText} />
              </IconWell>
            }
            title={t("support.req.aboutTransfer", { id: transferId, defaultValue: "Transfer {{id}}" })}
            chevron={false}
            wrap
          />
        </ListGroup>
      ) : null}
      {chosenOrder ? (
        <ListGroup title={t("support.req.about", { defaultValue: "About" })}>
          <ListRow
            leading={
              <IconWell>
                <Icon name="mart" size={18} color={colors.neutralText} />
              </IconWell>
            }
            title={chosenOrder.label}
            chevron={false}
            wrap
          />
        </ListGroup>
      ) : null}
      <Text style={styles.label}>{t("support.req.topicLabel", { defaultValue: "Topic" })}</Text>
      <FilterChips
        options={TOPICS.map((id) => ({ id, label: t(`support.req.topic_${id}`, { defaultValue: id }) }))}
        value={topic}
        onChange={setTopic}
      />

      {orderId && topic === "order" ? (
        <>
          <Text style={styles.label}>{t("support.req.whatHappened", { defaultValue: "What happened?" })}</Text>
          <FilterChips
            options={PROBLEMS.map((id) => ({ id, label: t(`support.req.problem_${id}`) }))}
            value={problem as (typeof PROBLEMS)[number]}
            onChange={(id) => {
              setProblem(id)
              setSubject([t(`support.req.problem_${id}`), String(params.subject || "")].filter(Boolean).join(" · ").slice(0, 120))
              setError(null)
            }}
          />
        </>
      ) : null}

      {!chosenOrder && orders && orders.length > 0 ? (
        <>
          <Text style={styles.label}>{t("support.req.relatedOrder", { defaultValue: "Related order (optional)" })}</Text>
          <FilterChips
            options={[{ id: "", label: t("support.req.noOrder", { defaultValue: "None" }) }, ...orders.map((o) => ({ id: o.id, label: o.label }))]}
            value={orderId}
            onChange={setOrderId}
          />
        </>
      ) : null}

      <Text style={styles.label}>{t("support.req.subject", { defaultValue: "Subject" })}</Text>
      <AppTextInput
        value={subject}
        onChangeText={(v) => {
          setSubject(v.slice(0, 120))
          setError(null)
        }}
        placeholder={t("support.req.subjectPlaceholder", { defaultValue: "What do you need help with?" })}
        placeholderTextColor={colors.subtle}
        style={styles.input}
      />

      <Text style={styles.label}>{t("support.req.message", { defaultValue: "Message" })}</Text>
      <AppTextInput
        value={body}
        onChangeText={(v) => {
          setBody(v)
          setError(null)
        }}
        multiline
        style={[styles.input, styles.multiline]}
      />
      <Text style={[styles.counter, [...body].length > MAX && styles.counterOver]}>{`${[...body].length} / ${MAX}`}</Text>

      <PhotoStrip state={photos} />

      {error ? (
        <View style={styles.errorBox} accessibilityRole="alert">
          <Text style={styles.errorText}>{error}</Text>
        </View>
      ) : null}
    </ScreenScroll>
    <StickyActionBar hint={t("support.replyNote", { defaultValue: "We reply here and by push." })}>
      <Button size="lg" label={t("support.req.send", { defaultValue: "Send request" })} busy={busy} disabled={[...body].length > MAX} onPress={() => void send()} />
    </StickyActionBar>
    </View>
  )
}

const styles = StyleSheet.create({
  label: { marginTop: 16, marginBottom: 8, fontSize: typeSize.meta, fontWeight: "700", color: colors.text },
  input: { minHeight: 48, paddingHorizontal: 14, borderRadius: radius.row, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, fontSize: typeSize.body, color: colors.text },
  multiline: { minHeight: 140, paddingTop: 12, textAlignVertical: "top" },
  counter: { marginTop: 4, marginBottom: 12, textAlign: "right", fontSize: typeSize.caption, color: colors.muted },
  counterOver: { color: colors.danger, fontWeight: "700" },
  errorBox: { marginBottom: 12, padding: 12, borderRadius: radius.row, backgroundColor: colors.dangerSurface },
  errorText: { fontSize: typeSize.meta, fontWeight: "600", color: colors.danger },
})
