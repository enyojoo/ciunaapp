import { useEffect, useMemo, useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { SafeAreaView } from "react-native-safe-area-context"
import { Check, Search, X } from "lucide-react-native"
import { AppTextInput } from "@/components/app-text-input"
import { WebAwareModal } from "@/components/web-aware-modal"
import { useWebCenteredModal } from "@/lib/web-centered-modal"
import { colors, radius, type as typeSize } from "@/lib/theme"

export function SheetPicker<T>({
  open,
  title,
  items,
  keyExtractor,
  labelExtractor,
  leadingExtractor,
  selectedId,
  onSelect,
  onClose,
}: {
  open: boolean
  title: string
  items: T[]
  keyExtractor: (item: T) => string
  labelExtractor: (item: T) => string
  /** Optional leading element (e.g. a flag) rendered before the label. */
  leadingExtractor?: (item: T) => ReactNode
  selectedId?: string | null
  onSelect: (item: T) => void
  onClose: () => void
}) {
  const dialog = useWebCenteredModal()
  const { t } = useTranslation("app")
  const [query, setQuery] = useState("")
  // Long lists (countries, currencies) get a search box; short ones stay a plain list.
  const searchable = items.length > 7
  useEffect(() => {
    if (!open) setQuery("")
  }, [open])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!searchable || !q) return items
    return items.filter((it) => labelExtractor(it).toLowerCase().includes(q) || keyExtractor(it).toLowerCase().includes(q))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items, query, searchable])

  return (
    <WebAwareModal visible={open} onRequestClose={onClose}>
      <SafeAreaView edges={dialog ? [] : ["bottom"]}>
        <View style={styles.head}>
          <Text style={styles.title}>{title}</Text>
          <Pressable onPress={onClose} style={styles.close} accessibilityLabel="Close">
            <X size={20} color={colors.text} />
          </Pressable>
        </View>
        {searchable ? (
          <View style={styles.searchBox}>
            <Search size={16} color={colors.muted} />
            <AppTextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t("picker.search", { defaultValue: "Search" })}
              placeholderTextColor={colors.subtle}
              style={styles.searchInput}
              autoCorrect={false}
            />
          </View>
        ) : null}
        <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled" style={searchable ? styles.tall : undefined}>
          {shown.map((item) => {
            const id = keyExtractor(item)
            const selected = selectedId === id
            return (
              <Pressable
                key={id}
                onPress={() => {
                  onSelect(item)
                  onClose()
                }}
                style={[styles.item, selected && styles.itemSelectedRow]}
                accessibilityState={{ selected }}
              >
                {leadingExtractor ? <View style={styles.leadingSlot}>{leadingExtractor(item)}</View> : null}
                <Text style={[styles.itemText, selected && styles.itemSelected]} numberOfLines={1}>
                  {labelExtractor(item)}
                </Text>
                {selected ? <Check size={20} color={colors.primary} strokeWidth={2.5} /> : null}
              </Pressable>
            )
          })}
        </ScrollView>
      </SafeAreaView>
    </WebAwareModal>
  )
}

const styles = StyleSheet.create({
  tall: { maxHeight: 420 },
  searchBox: { marginHorizontal: 20, marginBottom: 8, flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, borderRadius: radius.row, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 12 },
  searchInput: { flex: 1, fontSize: typeSize.body, color: colors.text, paddingVertical: 10 },
  head: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 20, paddingVertical: 16 },
  title: { fontSize: typeSize.headline, fontWeight: "600", color: colors.text },
  close: { height: 44, width: 44, alignItems: "center", justifyContent: "center" },
  list: { paddingHorizontal: 20, paddingBottom: 32 },
  item: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    paddingVertical: 12,
  },
  /** Same as {@link CountryPicker} rows — natural flag width, no clipping. */
  leadingSlot: { flexShrink: 0 },
  itemText: { flex: 1, minWidth: 0, fontSize: typeSize.body, color: colors.text },
  itemSelectedRow: { backgroundColor: colors.primaryTint, marginHorizontal: -20, paddingHorizontal: 20, borderBottomColor: "transparent" },
  itemSelected: { fontWeight: "600", color: colors.primaryText },
})
