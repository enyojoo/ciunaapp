import { useEffect, useMemo, useState, type ReactNode } from "react"
import { useTranslation } from "react-i18next"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { Search } from "@/components/ui/line-icons"
import { Icon } from "@/components/ui/icon"
import { AppTextInput } from "@/components/app-text-input"
import { Sheet } from "@/components/ui/sheet"
import { colors, radius, space, type as typeSize } from "@/lib/theme"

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

  const rows = shown.map((item) => {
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
                <Text style={[styles.itemText, selected && styles.itemSelected]}>
                  {labelExtractor(item)}
                </Text>
                {selected ? <Icon name="check" size={20} color={colors.primary} strokeWidth={2.5} /> : null}
              </Pressable>
            )
          })

  return (
    <Sheet open={open} title={title} onClose={onClose} size={searchable ? "tall" : "auto"} fill={searchable}>
      {searchable ? (
        <>
          <View style={styles.searchBox}>
            <Icon name="search" size={16} color={colors.muted} />
            <AppTextInput
              value={query}
              onChangeText={setQuery}
              placeholder={t("picker.search", { defaultValue: "Search" })}
              placeholderTextColor={colors.subtle}
              style={styles.searchInput}
              autoCorrect={false}
            />
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" style={styles.scroll}>
            {rows}
          </ScrollView>
        </>
      ) : (
        rows
      )}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  searchBox: { marginBottom: 8, flexDirection: "row", alignItems: "center", gap: 8, minHeight: 44, borderRadius: radius.row, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, paddingHorizontal: 12 },
  searchInput: { flex: 1, fontSize: typeSize.body, color: colors.text, paddingVertical: 10 },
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
  itemSelectedRow: { backgroundColor: colors.primaryTint, marginHorizontal: -space.gutter, paddingHorizontal: space.gutter, borderBottomColor: "transparent" },
  itemSelected: { fontWeight: "600", color: colors.primaryText },
})
