import { plainHeaderItem } from "@/lib/header-items"
import { useMemo, useState } from "react"
import { Platform, Pressable, StyleSheet, Text, View } from "react-native"
import { AppTextInput } from "@/components/app-text-input"
import { useInputFocusRing } from "@/lib/focused-input-box"
import { Stack, useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { ConfirmDialog } from "@/components/confirm-dialog"
import { Icon } from "@/components/ui/icon"
import { Avatar } from "@/components/avatar"
import { FlagIcon } from "@/components/flag-icon"
import { ListGroup, ListRow } from "@/components/ui/list-row"
import { SwipeRow } from "@/components/ui/swipe-row"
import { countryNameOf } from "@/lib/language-name"
import { flagCountryForCurrency } from "@/lib/currency-flag-country"
import type { RecipientRow } from "@/lib/types"
import { EmptyState } from "@/components/empty-state"
import { LoadError } from "@/components/load-error"
import { maskAccount } from "@/lib/mask-account"
import { ScreenScroll } from "@/components/screen"
import { useToast } from "@/components/toast-provider"
import { useAuth } from "@/lib/auth-context"
import { supabase } from "@/lib/supabase"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { useRecipients } from "@/lib/use-recipients"
import { colors, radius, type as typeSize } from "@/lib/theme"

export default function RecipientsScreen() {
  const { t, i18n } = useTranslation("app")
  const router = useRouter()
  const { user } = useAuth()
  const { showError } = useToast()
  const { data, loading, error, revalidate, mutate } = useRecipients(user?.id)
  const rows = data || []
  const [query, setQuery] = useState("")
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const searchFocus = useInputFocusRing()

  useFocusRevalidate(revalidate)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return rows
    return rows.filter(
      (r) => r.full_name.toLowerCase().includes(q) || (r.account_number || "").toLowerCase().includes(q),
    )
  }, [rows, query])

  const [pendingDelete, setPendingDelete] = useState<{ id: string; name: string } | null>(null)
  const remove = (id: string) => setPendingDelete({ id, name: rows.find((r) => r.id === id)?.full_name || "" })
  const doDelete = async (id: string) => {
    setDeletingId(id)
    const { error } = await supabase.from("recipients").delete().eq("id", id)
    setDeletingId(null)
    if (error) {
      // 23503: the recipient is used by a transfer, so it cannot be removed. Anything else is a general failure.
      showError(error.code === "23503" ? t("recipients.failedDeleteLinked") : t("recipients.failedDelete", { defaultValue: "Could not delete. Try again." }))
      return
    }
    mutate((prev) => (prev || []).filter((r) => r.id !== id))
  }

  const lang = i18n.language || "en"
  // Recipients are grouped by the country of their currency, A to Z.
  const groups = useMemo(() => {
    const byCountry = new Map<string, RecipientRow[]>()
    for (const r of filtered) {
      const key = flagCountryForCurrency(r.currency || "") || "_"
      byCountry.set(key, [...(byCountry.get(key) || []), r])
    }
    const name = (code: string) => (code === "_" ? "" : countryNameOf(code, lang))
    return [...byCountry.entries()].map(([code, list]) => ({ code, name: name(code), list })).sort((x, y) => x.name.localeCompare(y.name, lang))
  }, [filtered, lang])

  const addPill = (
    <Pressable onPress={() => router.push("/recipients/form")} accessibilityRole="button" style={styles.addPill}>
      <Text style={styles.addPillText}>{t("recipients.addShort", { defaultValue: "Add" })}</Text>
    </Pressable>
  )

  return (
    <ScreenScroll edges={["left", "right"]}>
      <Stack.Screen
        options={{
          headerRight: () => addPill,
          unstable_headerRightItems: plainHeaderItem(addPill),
        }}
      />

      <View style={[styles.searchBox, searchFocus.boxStyle]}>
        <Icon name="search" size={16} color={colors.muted} />
        <AppTextInput
          value={query}
          onChangeText={setQuery}
          onFocus={searchFocus.onFocus}
          onBlur={searchFocus.onBlur}
          placeholder={t("recipients.searchPlaceholder")}
          placeholderTextColor={colors.subtle}
          style={styles.searchInput}
        />
      </View>

      {loading && !data ? (
        <View accessibilityLabel={t("common.loading", { defaultValue: "Loading" })}>
          {[0, 1, 2].map((i) => (
            <View key={i} style={[styles.card, styles.skeletonCard]} />
          ))}
        </View>
      ) : error && !data ? (
        <LoadError onRetry={() => void revalidate()} />
      ) : filtered.length === 0 ? (
        <EmptyState art="search"
          title={query ? t("recipients.noMatchSearch") : t("recipients.noneFound")}
          body={query ? undefined : t("recipients.emptyAddHint")}
        />
      ) : (
        groups.map((g) => (
          <View key={g.code}>
            {g.name ? (
              <View style={styles.groupHead}>
                <FlagIcon code={g.code} size={16} />
                <Text style={styles.groupTitle}>{g.name}</Text>
              </View>
            ) : null}
            <ListGroup>
              {g.list.map((r) => (
                <View key={r.id} style={styles.rowBg}>
                <SwipeRow actions={[{ label: t("a11y.edit", { defaultValue: "Edit" }), icon: "edit", tone: "neutral", onPress: () => router.push(`/recipients/form?id=${r.id}`) }, { label: t("a11y.delete", { defaultValue: "Delete" }), icon: "trash", tone: "danger", onPress: () => remove(r.id) }]}>
                  <ListRow
                    title={r.full_name}
                    subtitle={[r.bank_name, maskAccount(r.account_number || r.iban)].filter(Boolean).join(" · ")}
                    leading={<Avatar name={r.full_name} size={44} />}
                    chevron={false}
                    onPress={() => router.push(`/recipients/form?id=${r.id}`)}
                    accessibilityLabel={r.full_name}
                  />
                </SwipeRow>
                </View>
              ))}
            </ListGroup>
          </View>
        ))
      )}
      <ConfirmDialog
        open={!!pendingDelete}
        title={t("recipients.confirmDeleteTitleNamed", { name: pendingDelete?.name || "", defaultValue: "Delete {{name}}?" })}
        description={t("recipients.confirmDeleteBody", { defaultValue: "This can't be undone." })}
        confirmLabel={t("recipients.deleteAction", { defaultValue: "Delete" })}
        cancelLabel={t("referrals.cancel", { defaultValue: "Cancel" })}
        destructive
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          const id = pendingDelete?.id
          setPendingDelete(null)
          if (id) void doDelete(id)
        }}
      />
    </ScreenScroll>
  )
}

const styles = StyleSheet.create({
  rowBg: { backgroundColor: colors.surface },
  addPill: { height: 34, paddingHorizontal: 16, borderRadius: 17, backgroundColor: colors.primary, alignItems: "center", justifyContent: "center", marginRight: Platform.OS === "ios" ? 0 : 12 },
  addPillText: { fontSize: typeSize.meta, fontWeight: "700", color: colors.onPrimary },
  groupHead: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 4, marginBottom: 6 },
  groupTitle: { fontSize: typeSize.caption, fontWeight: "700", letterSpacing: 0.4, textTransform: "uppercase", color: colors.muted },
  center: { paddingVertical: 60, alignItems: "center" },
  cardTap: { flex: 1, minWidth: 0, flexDirection: "row", alignItems: "center", gap: 12 },
  skeletonCard: { height: 82, backgroundColor: colors.neutralSurface, borderColor: colors.neutralSurface },
  addBtn: {
    marginBottom: 16,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: radius.row,
    backgroundColor: colors.primary,
  },
  addBtnText: { fontSize: typeSize.body, fontWeight: "600", color: colors.onPrimary },
  searchBox: {
    marginBottom: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 12,
  },
  searchInput: { flex: 1, fontSize: typeSize.body, color: colors.text, paddingVertical: 10 },
  card: {
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    padding: 14,
  },
  avatarWrap: { position: "relative" },
  flagBadge: {
    position: "absolute",
    bottom: -2,
    right: -2,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: colors.surface,
  },
  cardBody: { flex: 1, minWidth: 0, gap: 2 },
  name: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  meta: { fontSize: typeSize.caption, color: colors.muted },
  cardActions: { flexDirection: "row", gap: 4 },
  iconBtn: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
})
