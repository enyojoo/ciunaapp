import { useMemo, useState } from "react"
import { Pressable, StyleSheet, View } from "react-native"
import { AppTextInput } from "@/components/app-text-input"
import { useInputFocusRing } from "@/lib/focused-input-box"
import { Icon } from "@/components/ui/icon"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { LinearGradient } from "expo-linear-gradient"
import { RecipientAvatar } from "@/components/recipient-avatar"
import { AddRecipientSheet } from "@/components/send/add-recipient-sheet"
import { AppText } from "@/components/ui/app-text"
import { DesignIcon } from "@/components/ui/icon"
import { ListGroup, ListRow } from "@/components/ui/list-row"
import { maskAccount } from "@/lib/mask-account"
import type { CurrencyRow, RecipientRow } from "@/lib/types"
import { colors, illustration, radius, space } from "@/lib/theme"

export function SendRecipientStep({
  receiveCurrency,
  currencies,
  recipients,
  recipientId,
  onSelectRecipient,
  onRecipientCreated,
}: {
  receiveCurrency: string
  currencies: CurrencyRow[]
  recipients: RecipientRow[]
  recipientId: string | null
  onSelectRecipient: (id: string) => void
  onRecipientCreated: (recipient: RecipientRow) => void
}) {
  const { t } = useTranslation("app")
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [addOpen, setAddOpen] = useState(false)
  const searchFocus = useInputFocusRing()

  const filtered = useMemo(() => {
    const forCurrency = recipients.filter((r) => !r.currency || r.currency === receiveCurrency)
    const q = query.trim().toLowerCase()
    if (!q) return forCurrency
    return forCurrency.filter(
      (r) =>
        r.full_name.toLowerCase().includes(q) ||
        (r.account_number || "").toLowerCase().includes(q) ||
        (r.bank_name || "").toLowerCase().includes(q),
    )
  }, [recipients, receiveCurrency, query])

  return (
    <View style={styles.root}>
      <AppText variant="title">{t("send.mobile.recipientHeadline", { defaultValue: "Who receives it?" })}</AppText>

      <View style={[styles.searchBox, searchFocus.boxStyle]}>
        <Icon name="search" size={16} color={colors.muted} />
        <AppTextInput
          value={query}
          onChangeText={setQuery}
          onFocus={searchFocus.onFocus}
          onBlur={searchFocus.onBlur}
          placeholder={t("send.searchRecipients")}
          placeholderTextColor={colors.placeholder}
          style={styles.searchInput}
        />
      </View>

      {filtered.length === 0 ? (
        <View style={styles.empty}>
          <AppText variant="bodyStrong">
            {query
              ? t("send.noRecipientsSearch", { term: query })
              : t("send.noRecipientsCurrency", { currency: receiveCurrency })}
          </AppText>
          <AppText variant="meta" tone="muted">
            {t("send.addRecipientHint")}
          </AppText>
        </View>
      ) : (
        <ListGroup>
          <ListRow
            leading={
              <LinearGradient colors={[...illustration.addGradient]} style={styles.addIcon}>
                <Icon name="plus" size={22} color={colors.onPrimary} strokeWidth={2.5} />
              </LinearGradient>
            }
            title={t("send.addNewRecipient")}
            onPress={() => setAddOpen(true)}
          />
          {filtered.map((r) => (
            <ListRow
              key={r.id}
              leading={
                <RecipientAvatar
                  name={r.full_name}
                  currencyCode={r.currency || receiveCurrency}
                  size={40}
                />
              }
              title={r.full_name}
              subtitle={[r.bank_name, maskAccount(r.account_number)].filter(Boolean).join(" · ")}
              trailing={r.id === recipientId ? <DesignIcon name="check" size={20} color={colors.primaryText} /> : undefined}
              onPress={() => onSelectRecipient(r.id)}
              chevron={false}
            />
          ))}
        </ListGroup>
      )}

      {filtered.length === 0 ? (
        <Pressable style={styles.addStandalone} onPress={() => setAddOpen(true)} accessibilityRole="button">
          <LinearGradient colors={[...illustration.addGradient]} style={styles.addIcon}>
            <Icon name="plus" size={22} color={colors.onPrimary} strokeWidth={2.5} />
          </LinearGradient>
          <AppText variant="bodyStrong" style={styles.addStandaloneLabel}>
            {t("send.addNewRecipient")}
          </AppText>
        </Pressable>
      ) : null}

      <Pressable style={styles.manageLink} onPress={() => router.push("/recipients")} accessibilityRole="link">
        <AppText variant="label" tone="muted">
          {t("send.mobile.manageRecipients", { defaultValue: "Manage all recipients" })}
        </AppText>
      </Pressable>

      <AddRecipientSheet
        open={addOpen}
        receiveCurrency={receiveCurrency}
        currencies={currencies}
        onClose={() => setAddOpen(false)}
        onCreated={(recipient) => {
          onRecipientCreated(recipient)
          onSelectRecipient(recipient.id)
        }}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  root: { gap: space.lg },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: space.tap,
    borderRadius: radius.control,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.inputEdge,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
  },
  searchInput: { flex: 1, paddingVertical: space.sm },
  empty: { paddingVertical: space.sm, gap: space.xs },
  addIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
  },
  addStandalone: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: space.tap,
    paddingVertical: space.sm,
  },
  addStandaloneLabel: { flex: 1 },
  manageLink: { alignSelf: "center", paddingVertical: space.sm },
})