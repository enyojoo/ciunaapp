import { useEffect, useState } from "react"
import { StyleSheet, Text } from "react-native"
import AsyncStorage from "@react-native-async-storage/async-storage"
import { useTranslation } from "react-i18next"
import { DEFAULT_REGION, LIVE_REGIONS, REGION_PACKS, type RegionCode } from "@ciuna/shared"
import { CurrencyFlag } from "@/components/currency-flag"
import { SheetPicker } from "@/components/sheet-picker"
import { PressableScale } from "@/components/ui/pressable-scale"
import { countryNameOf } from "@/lib/language-name"
import { colors, radius, type as typeSize } from "@/lib/theme"

const KEY = "ciuna.region"

/** "Russia · RUB": the country being served, opening the choice. Renders nothing while only one country is live. */
export function RegionChip() {
  const { i18n, t } = useTranslation("app")
  const [code, setCode] = useState<RegionCode>(DEFAULT_REGION.code)
  const [open, setOpen] = useState(false)
  useEffect(() => {
    void AsyncStorage.getItem(KEY).then((v) => {
      if (v && v in REGION_PACKS) setCode(v as RegionCode)
    })
  }, [])
  if (LIVE_REGIONS.length < 2) return null
  const name = (c: RegionCode) => countryNameOf(c, i18n.language || "en")
  const label = `${name(code)} · ${REGION_PACKS[code].currency}`
  return (
    <>
      <PressableScale onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel={label} style={styles.chip}>
        <CurrencyFlag code={REGION_PACKS[code].currency} size={16} />
        <Text style={styles.text}>{label}</Text>
      </PressableScale>
      <SheetPicker<RegionCode>
        open={open}
        title={t("recipients.country", { defaultValue: "Country" })}
        items={LIVE_REGIONS}
        keyExtractor={(c) => c}
        labelExtractor={(c) => `${name(c)} · ${REGION_PACKS[c].currency}`}
        leadingExtractor={(c) => <CurrencyFlag code={REGION_PACKS[c].currency} size={20} />}
        selectedId={code}
        onSelect={(c) => {
          setCode(c)
          void AsyncStorage.setItem(KEY, c)
        }}
        onClose={() => setOpen(false)}
      />
    </>
  )
}

const styles = StyleSheet.create({
  chip: { flexDirection: "row", alignItems: "center", gap: 6, height: 36, paddingHorizontal: 12, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  text: { fontSize: typeSize.meta, fontWeight: "600", color: colors.text },
})
