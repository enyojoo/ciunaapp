import { useMemo, useState } from "react"
import { Pressable, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { SlidersHorizontal } from "lucide-react-native"
import { Button } from "@/components/ui/button"
import { Chip } from "@/components/ui/chip"
import { Sheet } from "@/components/ui/sheet"
import type { HubVendor } from "@/lib/types"
import { colors, radius, type as typeSize } from "@/lib/theme"

export type HowFilter = "any" | "pickup" | "delivery"
export type SortFilter = "recommended" | "rating"
export type CatalogFilters = { how: HowFilter; sort: SortFilter }
export const NO_FILTERS: CatalogFilters = { how: "any", sort: "recommended" }

/** Stores that match "how you get it" (Pickup, or a Delivery request), then the chosen order. Community and city are chosen elsewhere. */
export function applyStoreFilters(vendors: HubVendor[], f: CatalogFilters): HubVendor[] {
  let list = vendors
  if (f.how === "pickup") list = list.filter((v) => (v.pickup_point_count ?? 0) > 0 || Boolean(v.pickup_location))
  if (f.how === "delivery") list = list.filter((v) => Boolean(v.delivery_requests) || (v.delivery_zone_count ?? 0) > 0)
  if (f.sort === "rating") list = [...list].sort((a, b) => Number(b.rating_avg || 0) - Number(a.rating_avg || 0))
  return list
}

export function activeFilterCount(f: CatalogFilters): number {
  return (f.how !== "any" ? 1 : 0) + (f.sort !== "recommended" ? 1 : 0)
}

/** The Filters button (with a count when some are on) and its sheet: how you get it, sort, and one button with the result count. */
export function FiltersControl({ vendors, value, onChange }: { vendors: HubVendor[]; value: CatalogFilters; onChange: (f: CatalogFilters) => void }) {
  const { t } = useTranslation("app")
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<CatalogFilters>(value)
  const count = useMemo(() => applyStoreFilters(vendors, draft).length, [vendors, draft])
  const n = activeFilterCount(value)
  return (
    <>
      <Pressable
        onPress={() => {
          setDraft(value)
          setOpen(true)
        }}
        accessibilityRole="button"
        accessibilityLabel={t("hub.filters.title", { defaultValue: "Filters" })}
        style={styles.btn}
      >
        <SlidersHorizontal size={16} color={colors.text} strokeWidth={2} />
        <Text style={styles.btnText}>{n > 0 ? `${t("hub.filters.title", { defaultValue: "Filters" })} · ${n}` : t("hub.filters.title", { defaultValue: "Filters" })}</Text>
      </Pressable>
      <Sheet
        open={open}
        title={t("hub.filters.title", { defaultValue: "Filters" })}
        onClose={() => setOpen(false)}
        footer={
          <View style={styles.footer}>
            <Button
              size="lg"
              label={t("hub.filters.show", { count, defaultValue: "Show {{count}} stores" })}
              onPress={() => {
                onChange(draft)
                setOpen(false)
              }}
            />
            {activeFilterCount(draft) > 0 ? <Button size="lg" variant="ghost" label={t("hub.filters.reset", { defaultValue: "Reset" })} onPress={() => setDraft(NO_FILTERS)} /> : null}
          </View>
        }
      >
        <Text style={styles.label}>{t("hub.filters.how", { defaultValue: "How you get it" })}</Text>
        <View style={styles.row}>
          <Chip label={t("hub.filters.any", { defaultValue: "Any" })} selected={draft.how === "any"} onPress={() => setDraft({ ...draft, how: "any" })} />
          <Chip label={t("hub.filters.pickup", { defaultValue: "Pickup" })} selected={draft.how === "pickup"} onPress={() => setDraft({ ...draft, how: "pickup" })} />
          <Chip label={t("hub.filters.delivery", { defaultValue: "Delivery request" })} selected={draft.how === "delivery"} onPress={() => setDraft({ ...draft, how: "delivery" })} />
        </View>
        <Text style={styles.label}>{t("hub.filters.sort", { defaultValue: "Sort" })}</Text>
        <View style={styles.row}>
          <Chip label={t("hub.filters.recommended", { defaultValue: "Recommended" })} selected={draft.sort === "recommended"} onPress={() => setDraft({ ...draft, sort: "recommended" })} />
          <Chip label={t("hub.filters.rating", { defaultValue: "Top rated" })} selected={draft.sort === "rating"} onPress={() => setDraft({ ...draft, sort: "rating" })} />
        </View>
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
