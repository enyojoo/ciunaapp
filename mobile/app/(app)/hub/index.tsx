import { STORE_COLUMN } from "@/lib/layout-metrics"
import { useMemo } from "react"
import { HOME_WARM_ROUTES, useWarmRoutes } from "@/lib/use-warm-routes"
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { hubServiceLineTileCopy, type HubServiceLineRow } from "@ciuna/shared"
import { AppHeader } from "@/components/app-header"
import { EmptyState } from "@/components/empty-state"
import { LoadError } from "@/components/load-error"
import { HomeSlider } from "@/components/home-slider"
import { HOME_SLIDES, type HomeSlide } from "@/lib/home-slides"
import { Screen } from "@/components/screen"
import { Tile, TileSkeleton } from "@/components/tile"
import { useExternalLink } from "@/lib/external-link"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"
import { comingSoonSlugs, useHubServiceLines } from "@/lib/use-hub-service-line"
import { useRevalidateOnForeground } from "@/lib/use-revalidate-on-foreground"
import { lineHref } from "@/lib/hub"
import { useCatalogGridColumns } from "@/lib/responsive-layout"
import { useTabContentPadding } from "@/lib/use-tab-content-padding"
import { colors, radius, space } from "@/lib/theme"
import { useHomeSlides } from "@/lib/use-home-slides"

export default function HomeScreen() {
  const { t, i18n } = useTranslation("app")
  const tabContentPadding = useTabContentPadding()
  const router = useRouter()
  const { openLink } = useExternalLink()
  const { data, loading, error, refreshing, refresh, revalidate } = useHubServiceLines()
  const remote = useHomeSlides()
  const slides = useMemo<HomeSlide[]>(() => {
    if (remote.length === 0) return HOME_SLIDES
    const lang = i18n.language.slice(0, 2)
    const pick = (m: Record<string, string>) => m[lang] || m.en || Object.values(m)[0] || ""
    return remote.map((r) => ({ id: r.id, title: pick(r.title), body: pick(r.body), href: r.href, ad: r.ad }))
  }, [remote, i18n.language])
  const lines = data || []
  const open = (line: HubServiceLineRow) => {
    const href = lineHref(line)
    if (!href) return
    if (line.grid_kind === "external_url") {
      const { title } = hubServiceLineTileCopy(line, t, i18n.language)
      void openLink(href, title)
      return
    }
    router.push(href as never)
  }

  // Phones show two tiles per row; tablets and wider show three, live and "Soon" tiles flowing together.
  const wide = useCatalogGridColumns() > 2
  // Lines the design shows as "Soon" until Office switches them on: they appear dashed after the live ones.
  const soonSlugs = (loading || (lines.length === 0)) ? [] : ((comingSoonSlugs() ?? ["move", "home"]).filter((slug) => !lines.some((l) => l.slug === slug)))
  const perRow = wide ? 3 : 2
  const tiles = [
    ...lines.map((line) => {
      const { title, shortDescription } = hubServiceLineTileCopy(line, t, i18n.language)
      return <Tile key={line.id} title={title} description={shortDescription} iconUrl={line.icon_url} slug={line.slug} prefetch={lineHref(line)} onPress={() => open(line)} />
    }),
    ...soonSlugs.map((slug) => <Tile key={slug} slug={slug} title={t(`home.soon.${slug}.title`, { defaultValue: slug.charAt(0).toUpperCase() + slug.slice(1) })} description={t(`home.soon.${slug}.sub`, { defaultValue: "" })} soon={t("home.soon.badge")} />),
  ]
  // On a phone the "Soon" tiles keep their own row, as before.
  const groups = wide ? [tiles] : [tiles.slice(0, lines.length), tiles.slice(lines.length)]

  useFocusRevalidate(revalidate)
  useRevalidateOnForeground(revalidate)
  useWarmRoutes(HOME_WARM_ROUTES)

  return (
    <Screen edges={["top", "left", "right"]}>
      {/* Header stays fixed; search, slider and tiles scroll under it. */}
      <AppHeader />
      <ScrollView
        style={styles.flex}
        contentContainerStyle={[styles.scroll, STORE_COLUMN, { paddingBottom: tabContentPadding }]}
        // Tiles keep their own height and sit right under the slider. Stretching rows to fill the screen left
        // a dead gap between rows when Office has only four lines switched on.
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />
        }
      >
        {loading ? <View style={styles.heroSkeleton} /> : <HomeSlider slides={slides} />}
        {loading ? (
          <View style={styles.grid}>
            {[0, 1, 2].map((r) => (
              <View key={r} style={styles.row}>
                <View style={styles.cell}>
                  <TileSkeleton />
                </View>
                <View style={styles.cell}>
                  <TileSkeleton />
                </View>
              </View>
            ))}
          </View>
        ) : lines.length === 0 && error ? (
          <LoadError onRetry={() => void revalidate()} />
        ) : lines.length === 0 ? (
          <EmptyState glyph="globe"
            title={t("hub.unavailableTitle", { defaultValue: "Unavailable" })}
            body={t("hub.serviceUnavailable", { defaultValue: "This service is currently unavailable." })}
          />
        ) : (
          <View style={styles.grid}>
            {groups.flatMap((group, g) =>
              Array.from({ length: Math.ceil(group.length / perRow) }, (_, r) => {
                const cells = group.slice(r * perRow, r * perRow + perRow)
                return (
                  <View key={`${g}-${r}`} style={styles.row}>
                    {cells.map((tile) => (
                      <View key={tile.key} style={styles.cell}>
                        {tile}
                      </View>
                    ))}
                    {/* A short last row keeps the column width instead of stretching its tiles. */}
                    {wide ? Array.from({ length: perRow - cells.length }, (_, i) => <View key={i} style={styles.cell} />) : null}
                  </View>
                )
              }),
            )}
          </View>
        )}
      </ScrollView>
    </Screen>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  heroSkeleton: { height: 176, marginHorizontal: space.page, marginBottom: 16, borderRadius: radius.hero, backgroundColor: colors.skeletonTrack },
  scroll: { paddingTop: 16, paddingBottom: 40 },
  attention: { marginHorizontal: space.page, marginBottom: 8, minHeight: 44, justifyContent: "center" },
  attentionText: { fontWeight: "600", color: colors.primary },
  grid: { paddingHorizontal: space.page, gap: 12, paddingBottom: 10 },
  row: { flexDirection: "row", gap: 12 },
  cell: { flex: 1 },
})
