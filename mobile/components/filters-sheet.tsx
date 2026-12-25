import { useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { Icon } from "@/components/ui/icon"
import { Button } from "@/components/ui/button"
import { Chip } from "@/components/ui/chip"
import { Sheet } from "@/components/ui/sheet"
import { colors, radius, type as typeSize } from "@/lib/theme"

/** One question in the sheet. The first option is the "no filter" one. */
export type FilterGroup = { key: string; label: string; options: { id: string; label: string }[] }

/**
 * The Filters button (with a count when some are on) and its sheet: one single-choice group per question and one
 * button that says how many results the choice gives. Food, Mart and Experts all filter with it.
 */
export function FiltersSheetControl<T extends Record<string, string>>({
  groups,
  value,
  none,
  onChange,
  showLabel,
}: {
  groups: FilterGroup[]
  value: T
  none: T
  onChange: (next: T) => void
  showLabel: (draft: T) => string
}) {
  const { t } = useTranslation("app")
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<T>(value)
  const on = (f: T) => Object.keys(none).filter((k) => f[k] !== none[k]).length
  const n = on(value)
  const title = t("hub.filters.title", { defaultValue: "Filters" })
  return (
    <>
      <Pressable
        onPress={() => {
          setDraft(value)
          setOpen(true)
        }}
        accessibilityRole="button"
        accessibilityLabel={title}
        style={styles.btn}
      >
        <Icon name="filter" size={16} color={colors.text} strokeWidth={2} />
        <Text style={styles.btnText}>{n > 0 ? `${title} · ${n}` : title}</Text>
      </Pressable>
      <Sheet
        open={open}
        title={title}
        onClose={() => setOpen(false)}
        footer={
          <View style={styles.footer}>
            <Button
              size="lg"
              label={showLabel(draft)}
              onPress={() => {
                onChange(draft)
                setOpen(false)
              }}
            />
            {on(draft) > 0 ? <Button size="lg" variant="ghost" label={t("hub.filters.reset", { defaultValue: "Reset" })} onPress={() => setDraft(none)} /> : null}
          </View>
        }
      >
        {groups.map((g) => (
          <View key={g.key}>
            <Text style={styles.label}>{g.label}</Text>
            <View style={styles.row}>
              {g.options.map((o) => (
                <Chip key={o.id} label={o.label} selected={draft[g.key] === o.id} onPress={() => setDraft({ ...draft, [g.key]: o.id })} />
              ))}
            </View>
          </View>
        ))}
      </Sheet>
    </>
  )
}

const styles = StyleSheet.create({
  btn: { flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start", height: 36, paddingHorizontal: 14, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  btnText: { fontSize: typeSize.meta, fontWeight: "600", color: colors.text },
  label: { marginTop: 8, marginBottom: 8, fontSize: typeSize.meta, fontWeight: "700", color: colors.text },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  footer: { gap: 8 },
})
