import { useMemo, useState } from "react"
import { Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import { COMMUNITY_IDS, type CommunityId } from "@ciuna/shared"
import { DirectorySearch } from "@/components/directory-filters"
import { HeaderPill, PickerEmpty, PickerRow, pickerStyles } from "@/components/header-picker"
import { Sheet } from "@/components/ui/sheet"
import { useAvailableCommunities, useCommunity, useMyCommunities } from "@/lib/community"

const fold = (v: string) => v.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim()

/**
 * Header control for Food and Mart, beside the city: the community the shopper is browsing for (or "Community"). Its
 * sheet works like the city one: search, All communities, the shopper's own, then those with stores here, then the rest. It is a look for
 * now: the saved communities do not change.
 */
export function CommunityPill({ line }: { line: "food" | "mart" }) {
  const { t } = useTranslation("app")
  const { community, setCommunity } = useCommunity()
  const available = useAvailableCommunities(line)
  const { mine } = useMyCommunities()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState("")

  const name = (id: CommunityId) => t(`hub.community_${id}`, { defaultValue: id })
  const label = t("hub.communityLabel", { defaultValue: "Community" })
  const all = t("hub.communityAll", { defaultValue: "All communities" })
  const close = () => {
    setOpen(false)
    setQuery("")
  }
  const choose = (next: CommunityId | null) => {
    setCommunity(next)
    close()
  }

  const q = fold(query)
  const sections = useMemo(() => {
    // Found by its name in the app language or in English.
    if (q) return [{ key: "results", title: "", ids: COMMUNITY_IDS.filter((id) => fold(t(`hub.community_${id}`, { defaultValue: id })).includes(q) || id.replace(/_/g, " ").includes(q)) }]
    return [
      { key: "mine", title: t("hub.myCommunities", { defaultValue: "My communities" }), ids: mine },
      { key: "stores", title: t("hub.locationDelivering", { defaultValue: "Stores available" }), ids: available.filter((id) => !mine.includes(id)) },
      { key: "more", title: t("hub.communityMore", { defaultValue: "More communities" }), ids: COMMUNITY_IDS.filter((id) => !available.includes(id) && !mine.includes(id)) },
    ].filter((s) => s.ids.length > 0)
  }, [q, available, mine, t])

  return (
    <>
      <HeaderPill icon="users" label={community ? name(community) : label} accessibilityLabel={`${label}: ${community ? name(community) : all}`} onPress={() => setOpen(true)} />
      <Sheet open={open} title={t("hub.communityTitle", { defaultValue: "Choose a community" })} onClose={close} size="tall">
        <Text style={pickerStyles.hint}>
          {t("hub.communityHint", { defaultValue: "Show stores that serve a community, such as Nigerian or Chinese food and groceries." })}
        </Text>
        <DirectorySearch value={query} onChange={setQuery} placeholder={t("hub.communitySearch", { defaultValue: "Search communities" })} />
        {!q ? <PickerRow label={all} selected={!community} onPress={() => choose(null)} /> : null}
        {sections.map((sec) => (
          <View key={sec.key}>
            {sec.title ? <Text style={pickerStyles.section}>{sec.title}</Text> : null}
            {sec.ids.map((id) => (
              <PickerRow key={id} label={name(id)} selected={community === id} onPress={() => choose(id)} />
            ))}
          </View>
        ))}
        {q && sections[0].ids.length === 0 ? (
          <PickerEmpty title={t("hub.noCommunityTitle", { defaultValue: "No community found" })} clear={t("hub.clearSearch", { defaultValue: "Clear search" })} onClear={() => setQuery("")} />
        ) : null}
      </Sheet>
    </>
  )
}
