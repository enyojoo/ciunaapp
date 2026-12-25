import { useTranslation } from "react-i18next"
import { FiltersSheetControl, type FilterGroup } from "@/components/filters-sheet"
import type { HubVendor } from "@/lib/types"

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

/** Filters for Food and Mart: how you get it, and sort. */
export function FiltersControl({ vendors, value, onChange }: { vendors: HubVendor[]; value: CatalogFilters; onChange: (f: CatalogFilters) => void }) {
  const { t } = useTranslation("app")
  const groups: FilterGroup[] = [
    {
      key: "how",
      label: t("hub.filters.how", { defaultValue: "How you get it" }),
      options: [
        { id: "any", label: t("hub.filters.any", { defaultValue: "Any" }) },
        { id: "pickup", label: t("hub.filters.pickup", { defaultValue: "Pickup" }) },
        { id: "delivery", label: t("hub.filters.delivery", { defaultValue: "Delivery request" }) },
      ],
    },
    {
      key: "sort",
      label: t("hub.filters.sort", { defaultValue: "Sort" }),
      options: [
        { id: "recommended", label: t("hub.filters.recommended", { defaultValue: "Recommended" }) },
        { id: "rating", label: t("hub.filters.rating", { defaultValue: "Top rated" }) },
      ],
    },
  ]
  return (
    <FiltersSheetControl
      groups={groups}
      value={value}
      none={NO_FILTERS}
      onChange={onChange}
      showLabel={(draft) => t("hub.filters.show", { count: applyStoreFilters(vendors, draft).length, defaultValue: "Show {{count}} stores" })}
    />
  )
}
