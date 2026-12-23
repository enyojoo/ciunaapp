import { useEffect, useRef } from "react"
import { StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { ChipRow } from "@/components/ui"
import { useSavedAddresses, type SavedAddress } from "@/lib/addresses"
import { colors, type as typeSize } from "@/lib/theme"

/**
 * Checkout: the saved addresses as chips above the address field. The default one fills an empty field on arrival.
 * Nothing shows when there are none or the API does not have the feature.
 */
export function SavedAddressPicker({ value, onPick }: { value: string; onPick: (a: SavedAddress, chosenByPerson: boolean) => void }) {
  const { t } = useTranslation("app")
  const { addresses } = useSavedAddresses()
  const prefilled = useRef(false)

  useEffect(() => {
    if (prefilled.current || !addresses.length) return
    prefilled.current = true
    const first = addresses.find((a) => a.isDefault)
    if (first && !value.trim()) onPick(first, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when the list first arrives
  }, [addresses.length])

  if (!addresses.length) return null
  const chosen = addresses.find((a) => a.addressLine === value)?.id ?? ""
  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{t("addresses.saved")}</Text>
      <ChipRow
        inset={0}
        value={chosen}
        onChange={(id) => {
          const a = addresses.find((x) => x.id === id)
          if (a) onPick(a, true)
        }}
        options={addresses.map((a) => ({ id: a.id, label: a.label || (a.addressLine.length > 32 ? `${a.addressLine.slice(0, 30)}…` : a.addressLine) }))}
        accessibilityLabel={t("addresses.saved")}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { gap: 4, marginBottom: 12 },
  label: { fontSize: typeSize.meta, fontWeight: "600", color: colors.text },
})
