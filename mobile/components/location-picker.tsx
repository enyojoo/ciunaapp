import { useMemo, useState } from "react"
import { Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { sameCity } from "@ciuna/shared"
import { DirectorySearch } from "@/components/directory-filters"
import { HeaderPill, PickerEmpty, PickerRow, pickerStyles } from "@/components/header-picker"
import { Sheet } from "@/components/ui/sheet"
import { useDeliveryCities, useLocationCity } from "@/lib/location"
import { useCities } from "@/lib/platform-lists"

/**
 * Header control for Food, Mart and Experts: the chosen city (or "Location") with a pin. Tapping it opens a sheet with
 * every Russian city of 100,000+ people, searchable in English or Russian. Nothing to type to start: cities where stores
 * deliver come first, then the biggest cities, then A to Z. The choice is shared by all three lines.
 */
export function LocationPill() {
  const { t, i18n } = useTranslation("app")
  const { city, setCity } = useLocationCity()
  const delivering = useDeliveryCities()
  const cities = useCities()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")
  const lang = i18n.language || "en"
  const label = city ? cities.label(city, lang) : t("hub.locationLabel", { defaultValue: "Location" })

  const close = () => {
    setOpen(false)
    setQuery("")
  }
  const choose = (next: string | null) => {
    void setCity(next)
    close()
  }

  const sections = useMemo(() => {
    if (query.trim()) return [{ key: "results", title: "", cities: cities.search(query) }]
    const out: { key: string; title: string; cities: string[] }[] = []
    if (delivering.length > 0) out.push({ key: "delivering", title: t("hub.locationDelivering", { defaultValue: "Delivery available" }), cities: delivering })
    const rest = (list: string[]) => list.filter((c) => !delivering.some((d) => sameCity(d, c)))
    const popular = rest(cities.popular)
    if (popular.length > 0) out.push({ key: "popular", title: t("hub.locationPopular", { defaultValue: "Popular" }), cities: popular })
    out.push({
      key: "all",
      title: t("hub.locationAllCities", { defaultValue: "All cities" }),
      cities: rest(cities.all).filter((c) => !popular.includes(c)).sort((a, b) => cities.label(a, lang).localeCompare(cities.label(b, lang), lang)),
    })
    return out
  }, [query, delivering, lang, t, cities])

  const noResults = query.trim() && sections[0].cities.length === 0

  return (
    <>
      <HeaderPill
        icon="pin"
        label={label}
        accessibilityLabel={`${t("hub.locationLabel", { defaultValue: "Location" })}: ${city ? cities.label(city, lang) : t("hub.locationAll", { defaultValue: "All areas" })}`}
        onPress={() => {
          setQuery("")
          setOpen(true)
        }}
      />
      <Sheet open={open} title={t("hub.locationTitle", { defaultValue: "Choose your area" })} onClose={close} size="tall">
        <Text style={pickerStyles.hint}>
          {t("hub.locationHint", { defaultValue: "We show stores that deliver to the city you pick, plus pickup-only stores and digital items." })}
        </Text>
        <DirectorySearch value={query} onChange={setQuery} placeholder={t("hub.locationSearch", { defaultValue: "Search cities" })} />
        {!query.trim() ? <PickerRow label={t("hub.locationAll", { defaultValue: "All areas" })} selected={!city} onPress={() => choose(null)} /> : null}
        {sections.map((sec) => (
          <View key={sec.key}>
            {sec.title ? <Text style={pickerStyles.section}>{sec.title}</Text> : null}
            {sec.cities.map((c) => (
              <PickerRow key={sec.key + c} label={cities.label(c, lang)} sub={otherName(c, lang, cities.label)} selected={sameCity(city, c)} onPress={() => choose(c)} />
            ))}
          </View>
        ))}
        {noResults ? (
          <PickerEmpty title={t("hub.noCityTitle", { defaultValue: "No city found" })} clear={t("hub.clearSearch", { defaultValue: "Clear search" })} onClear={() => setQuery("")} />
        ) : null}
      </Sheet>
    </>
  )
}

/** The city name in the other language (Russian when the app is English, and the reverse), shown as the second line. */
function otherName(c: string, lang: string, label: (c: string, lang: string) => string): string | undefined {
  const here = label(c, lang)
  const other = label(c, lang.toLowerCase().startsWith("ru") ? "en" : "ru")
  return other && other !== here ? other : undefined
}
