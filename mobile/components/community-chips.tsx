import { View } from "react-native"
import { useTranslation } from "react-i18next"
import type { CommunityId } from "@ciuna/shared"
import { ChipRow } from "@/components/ui/chip"
import { useAvailableCommunities, useCommunity } from "@/lib/community"

/** Community chips under the header of Food and Mart (MobileCatalog): All communities, then the ones a store serves. */
export function CommunityChips() {
  const { t } = useTranslation("app")
  const { community, setCommunity } = useCommunity()
  const available = useAvailableCommunities()
  if (available.length === 0 && !community) return null
  const options = community && !available.includes(community) ? [community, ...available] : available
  const name = (id: CommunityId) => t(`hub.community_${id}`, { defaultValue: id })
  return (
    <View style={{ marginHorizontal: -20 }}>
    <ChipRow
      inset={20}
      options={[{ id: "all", label: t("hub.communityAll", { defaultValue: "All communities" }) }, ...options.map((id) => ({ id: id as string, label: name(id) }))]}
      value={community ?? "all"}
      onChange={(id) => void setCommunity(id === "all" ? null : (id as CommunityId))}
      accessibilityLabel={t("hub.communityLabel", { defaultValue: "Community" })}
    />
    </View>
  )
}
