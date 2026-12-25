import { useTranslation } from "react-i18next"
import { EmptyState } from "@/components/empty-state"
import { useCommunity } from "@/lib/community"
import { useLocationCity } from "@/lib/location"

/** Food or Mart has stores, but none for the chosen city and community. One button widens the search again. */
export function NoStoresHere() {
  const { t } = useTranslation("app")
  const { community, setCommunity } = useCommunity()
  const { city, setCity } = useLocationCity()
  const action = community
    ? { label: t("hub.communityAll", { defaultValue: "All communities" }), run: () => setCommunity(null) }
    : city
      ? { label: t("hub.locationAll", { defaultValue: "All areas" }), run: () => void setCity(null) }
      : null
  return <EmptyState art="search" title={t("hub.noStoresForFilter")} actionLabel={action?.label} onAction={action?.run} />
}
