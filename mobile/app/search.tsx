import { NARROW_COLUMN } from "@/lib/layout-metrics"
import { CatalogGrid } from "@/components/catalog-grid"
import { BackButton } from "@/components/ui/back-button"
import { HighlightProvider } from "@/components/highlight"
import { FilterChips } from "@/components/filter-chips"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { Redirect, useLocalSearchParams, useRouter } from "expo-router"
import { Clock, Search as SearchIcon, X } from "lucide-react-native"
import { useTranslation } from "react-i18next"
import { AppTextInput } from "@/components/app-text-input"
import { ExpertDirectoryCard, expertProfilePath } from "@/components/expert-catalog"
import { LoadError } from "@/components/load-error"
import { Avatar } from "@/components/avatar"
import { Button } from "@/components/ui/button"
import { Chip } from "@/components/ui/chip"
import { IconWell, ListGroup, ListRow } from "@/components/ui/list-row"
import { Media } from "@/components/ui/media"
import { formatCardPrice, hubProductEffectivePrice } from "@/lib/money"
import { usePopularSearches } from "@/lib/use-popular-searches"
import { ProductCard, ProductCardSkeleton } from "@/components/product-card"
import { Screen } from "@/components/screen"
import { StoreGridCard, StoreGridSkeleton } from "@/components/store-item"
import { useAuth } from "@/lib/auth-context"
import { attachVendorsToProducts } from "@/lib/hub-catalog"
import { hubMarketplaceVendorPath, hubProductDetailPath } from "@/lib/hub"
import { addRecentSearch, clearRecentSearches, readRecentSearches, removeRecentSearch } from "@/lib/recent-searches"
import { ApiError, authJson, isAbort } from "@/lib/social-api"
import type { ExpertProfile, HubProduct, HubVendor } from "@/lib/types"
import { colors, radius, space, type as typeSize } from "@/lib/theme"

type Scope = "all" | "food" | "mart" | "experts"
type Group = "all" | "products" | "stores" | "experts"
type Results = { products: HubProduct[]; vendors: HubVendor[]; experts: ExpertProfile[] }
type Phase = "idle" | "loading" | "ready" | "error" | "limited"

const MIN = 2
const DEBOUNCE_MS = 350

export default function SearchScreen() {
  const { line } = useLocalSearchParams<{ line?: string }>()
  const initialScope: Scope = ["food", "mart", "experts"].includes(String(line)) ? (String(line) as Scope) : "all"
  const { user, loading: authLoading } = useAuth()
  const { t } = useTranslation("app")
  const router = useRouter()
  const inputRef = useRef<{ focus: () => void } | null>(null)

  const [scope, setScope] = useState<Scope>(initialScope)
  const [text, setText] = useState("")
  const [phase, setPhase] = useState<Phase>("idle")
  const [results, setResults] = useState<Results | null>(null)
  const [group, setGroup] = useState<Group>("all")
  const [recents, setRecents] = useState<string[]>([])
  const [retryTick, setRetryTick] = useState(0)

  const live = usePopularSearches()
  const fixed = (t("search.popularTerms", { returnObjects: true, defaultValue: [] }) as unknown as string[]) || []
  const popular = live.length >= 3 ? live : fixed
  const term = text.trim()
  const tooShort = term.length > 0 && term.length < MIN

  useEffect(() => {
    void readRecentSearches().then(setRecents)
  }, [])

  useEffect(() => {
    if (term.length < MIN) {
      setPhase("idle")
      setResults(null)
      return
    }
    const ctrl = new AbortController()
    setPhase("loading")
    const timer = setTimeout(async () => {
      try {
        const body = await authJson<Partial<Results>>(
          `/api/hub/search?q=${encodeURIComponent(term)}&line=${scope}&limit=12`,
          { signal: ctrl.signal },
        )
        if (ctrl.signal.aborted) return
        setResults({ products: body.products || [], vendors: body.vendors || [], experts: body.experts || [] })
        setGroup("all")
        setPhase("ready")
      } catch (e) {
        if (isAbort(e) || ctrl.signal.aborted) return
        setPhase(e instanceof ApiError && e.status === 429 ? "limited" : "error")
      }
    }, DEBOUNCE_MS)
    return () => {
      clearTimeout(timer)
      ctrl.abort()
    }
  }, [term, scope, retryTick])

  const remember = useCallback(() => {
    if (term.length >= MIN) void addRecentSearch(term).then(setRecents)
  }, [term])

  const products = useMemo(
    () =>
      attachVendorsToProducts(results?.products || [], results?.vendors || [], scope === "all" ? "food" : scope).filter(
        (p) => p.service_line_slug === "food" || p.service_line_slug === "mart",
      ),
    [results, scope],
  )
  const vendors = (results?.vendors || []).filter((v) => v.service_line_slug === "food" || v.service_line_slug === "mart")
  const experts = results?.experts || []
  const total = products.length + vendors.length + experts.length

  if (!authLoading && !user) return <Redirect href="/auth/login" />

  const showProducts = products.length > 0 && (group === "all" || group === "products")
  const showStores = vendors.length > 0 && (group === "all" || group === "stores")
  const showExperts = experts.length > 0 && (group === "all" || group === "experts")

  // In "All" each group shows its first few results with a See all link; a single group shows everything.
  const LIMIT = 4
  const shown = <T,>(list: T[]) => (group === "all" ? list.slice(0, LIMIT) : list)
  const head = (title: string, count: number, target: Group) => (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {group === "all" && count > LIMIT ? (
        <Pressable onPress={() => setGroup(target)} accessibilityRole="button" hitSlop={8}>
          <Text style={styles.link}>{t("search.seeAll", { count, defaultValue: "See all ({{count}})" })}</Text>
        </Pressable>
      ) : null}
    </View>
  )

  const chips: { id: Group; label: string; count?: number }[] = [
    { id: "all", label: t("search.all", { defaultValue: "All" }), count: total } as { id: Group; label: string; count?: number },
    ...(products.length ? [{ id: "products" as Group, label: t("search.products", { defaultValue: "Products" }), count: products.length }] : []),
    ...(vendors.length ? [{ id: "stores" as Group, label: t("search.stores", { defaultValue: "Stores" }), count: vendors.length }] : []),
    ...(experts.length ? [{ id: "experts" as Group, label: t("search.experts", { defaultValue: "Experts" }), count: experts.length }] : []),
  ]

  const placeholder =
    scope === "food"
      ? t("search.placeholderFood", { defaultValue: "Search Food" })
      : scope === "mart"
        ? t("search.placeholderMart", { defaultValue: "Search Mart" })
        : scope === "experts"
          ? t("search.placeholderExperts", { defaultValue: "Search experts" })
          : t("search.placeholder", { defaultValue: "Search products, stores, experts" })

  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(app)/hub" as never))

  const grid = (children: React.ReactNode) => <CatalogGrid style={styles.grid}>{children}</CatalogGrid>

  return (
    <HighlightProvider query={text}>
    <Screen edges={["top", "left", "right"]} style={NARROW_COLUMN}>
      <View style={styles.header}>
        <BackButton onPress={goBack} label={t("search.back", { defaultValue: "Back" })} />
        <View style={styles.field}>
          <SearchIcon size={18} color={colors.muted} strokeWidth={2.2} />
          <AppTextInput
            ref={inputRef as never}
            value={text}
            onChangeText={setText}
            placeholder={placeholder}
            placeholderTextColor={colors.subtle}
            accessibilityLabel={placeholder}
            autoFocus
            returnKeyType="search"
            autoCorrect={false}
            onSubmitEditing={remember}
            style={styles.input}
          />
          {text ? (
            <Pressable
              onPress={() => setText("")}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={t("search.clear", { defaultValue: "Clear" })}
            >
              <X size={18} color={colors.muted} strokeWidth={2.2} />
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView style={styles.flex} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {term.length === 0 || tooShort ? (
          <>
            {tooShort ? (
              <Text style={styles.hint}>{t("search.minHint", { defaultValue: "Type at least 2 characters." })}</Text>
            ) : null}
            {recents.length > 0 ? (
              <ListGroup title={t("search.recent", { defaultValue: "Recent" })}>
                {recents.map((r) => (
                  <ListRow
                    key={r}
                    leading={
                      <IconWell>
                        <Clock size={16} color={colors.neutralText} strokeWidth={2} />
                      </IconWell>
                    }
                    title={r}
                    chevron={false}
                    onPress={() => setText(r)}
                    trailing={
                      <Pressable
                        onPress={() => void removeRecentSearch(r).then(setRecents)}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={t("search.removeRecent", { term: r, defaultValue: "Remove {{term}}" })}
                      >
                        <X size={16} color={colors.muted} strokeWidth={2} />
                      </Pressable>
                    }
                  />
                ))}
              </ListGroup>
            ) : null}
            {!tooShort && popular.length > 0 ? (
              <View style={styles.section}>
                <Text style={styles.eyebrow}>{t("search.popular", { defaultValue: "Popular near you" }).toUpperCase()}</Text>
                <View style={styles.suggest}>
                  {popular.map((w) => (
                    <Chip key={w} label={w} onPress={() => setText(w)} />
                  ))}
                </View>
              </View>
            ) : null}
          </>
        ) : phase === "loading" ? (
          <View>
            {grid(
              <>
                <ProductCardSkeleton />
                <ProductCardSkeleton />
                <StoreGridSkeleton />
                <StoreGridSkeleton />
              </>,
            )}
          </View>
        ) : phase === "limited" ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>
              {t("search.rateLimited", { defaultValue: "Too many searches. Try again in a minute." })}
            </Text>
          </View>
        ) : phase === "error" ? (
          <LoadError onRetry={() => setRetryTick((n) => n + 1)} />
        ) : phase === "ready" && total === 0 ? (
          <View style={styles.none}>
            <Text style={styles.noneTitle}>{t("search.noResultsTitle", { q: term, defaultValue: "No results for “{{q}}”" })}</Text>
            <Text style={styles.noneBody}>{t("search.noResultsBody", { defaultValue: "Check the spelling or try a shorter word. You can also browse Food." })}</Text>
            <View style={styles.noneActions}>
              <Button size="sm" variant="secondary" fullWidth={false} label={t("search.clearSearch", { defaultValue: "Clear search" })} onPress={() => setText("")} />
              {scope !== "all" ? <Button size="sm" variant="secondary" fullWidth={false} label={t("search.searchAll", { defaultValue: "Search everywhere" })} onPress={() => setScope("all")} /> : null}
              <Button size="sm" variant="secondary" fullWidth={false} label={t("search.browseFood", { defaultValue: "Browse Food" })} onPress={() => router.replace("/(app)/hub/food" as never)} />
            </View>
          </View>
        ) : phase === "ready" ? (
          <View style={styles.resultsWrap}>
            {chips.length > 2 ? <FilterChips options={chips} value={group} onChange={setGroup} /> : null}
            {showStores ? (
              <ListGroup title={t("search.stores", { defaultValue: "Stores" })}>
                {shown(vendors).map((v) => (
                  <ListRow
                    key={v.id}
                    leading={<Media uri={v.photo_url} fallback={v.service_line_slug === "mart" ? "mart" : "food"} width={44} height={44} rounded={12} />}
                    title={v.name}
                    subtitle={[Number(v.rating_count) > 0 && Number(v.rating_avg) > 0 ? `★ ${Number(v.rating_avg).toFixed(1)}` : null, v.location].filter(Boolean).join(" · ") || undefined}
                    onPress={() => {
                      remember()
                      router.push(hubMarketplaceVendorPath(String(v.service_line_slug), v.slug) as never)
                    }}
                  />
                ))}
              </ListGroup>
            ) : null}
            {group === "all" && vendors.length > LIMIT ? <SeeAll label={t("search.seeAll", { count: vendors.length, defaultValue: "See all ({{count}})" })} onPress={() => setGroup("stores")} /> : null}
            {showProducts ? (
              <ListGroup title={t("search.products", { defaultValue: "Products" })}>
                {shown(products).map((p) => {
                  const lineSlug = p.service_line_slug as "food" | "mart"
                  const cur = p.fixed_currency || p.default_input_currency || ""
                  const amount = hubProductEffectivePrice(p)
                  return (
                    <ListRow
                      key={p.id}
                      leading={<Media uri={p.image_url} fallback={lineSlug} width={44} height={44} rounded={12} />}
                      title={p.title}
                      subtitle={p.vendor?.name || undefined}
                      value={p.pricing_type !== "user_input" && amount != null ? formatCardPrice(amount, cur) : undefined}
                      chevron={false}
                      onPress={() => {
                        remember()
                        router.push(hubProductDetailPath(lineSlug, p.id) as never)
                      }}
                    />
                  )
                })}
              </ListGroup>
            ) : null}
            {group === "all" && products.length > LIMIT ? <SeeAll label={t("search.seeAll", { count: products.length, defaultValue: "See all ({{count}})" })} onPress={() => setGroup("products")} /> : null}
            {showExperts ? (
              <ListGroup title={t("search.experts", { defaultValue: "Experts" })}>
                {shown(experts).map((ex) => {
                  const fp = ex.from_price
                  const price =
                    fp && "quote" in fp
                      ? t("experts.directory.customQuote", { defaultValue: "Custom quote" })
                      : fp
                        ? t(fp.per === "hour" ? "experts.directory.fromPerHour" : "experts.directory.from", { price: formatCardPrice(fp.amount, fp.currency), defaultValue: fp.per === "hour" ? "From {{price}}/hr" : "From {{price}}" })
                        : null
                  return (
                    <ListRow
                      key={ex.id}
                      leading={<Avatar name={ex.display_name} size={44} uri={ex.image_url} />}
                      title={ex.display_name}
                      subtitle={[Number(ex.rating_count) > 0 && Number(ex.rating_avg) > 0 ? `★ ${Number(ex.rating_avg).toFixed(1)}` : null, price].filter(Boolean).join(" · ") || undefined}
                      onPress={() => {
                        remember()
                        router.push(expertProfilePath(ex) as never)
                      }}
                    />
                  )
                })}
              </ListGroup>
            ) : null}
            {group === "all" && experts.length > LIMIT ? <SeeAll label={t("search.seeAll", { count: experts.length, defaultValue: "See all ({{count}})" })} onPress={() => setGroup("experts")} /> : null}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
    </HighlightProvider>
  )
}

function SeeAll({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} accessibilityRole="button" hitSlop={8} style={{ alignSelf: "flex-start", minHeight: 36, justifyContent: "center" }}>
      <Text style={{ fontSize: typeSize.meta, fontWeight: "700", color: colors.primaryText }}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  resultsWrap: { gap: 12 },
  eyebrow: { marginBottom: 8, fontSize: typeSize.caption, fontWeight: "700", letterSpacing: 0.5, color: colors.muted },
  noneActions: { marginTop: 12, flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" },
  flex: { flex: 1 },
  header: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  back: { width: 40, height: 44, alignItems: "center", justifyContent: "center" },
  field: {
    flex: 1,
    minHeight: 46,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
  },
  input: { flex: 1, minWidth: 0, minHeight: 44, fontSize: typeSize.body, color: colors.text },
  body: { paddingHorizontal: space.page, paddingTop: 12, paddingBottom: 40 },
  hint: { marginBottom: 16, fontSize: typeSize.meta, color: colors.muted },
  hintMuted: { paddingVertical: 32, textAlign: "center", fontSize: typeSize.body, color: colors.muted },
  section: { marginTop: 4 },
  sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 4 },
  sectionTitle: { marginBottom: 12, fontSize: typeSize.headline, fontWeight: "600", color: colors.text },
  link: { fontSize: typeSize.meta, fontWeight: "600", color: colors.primaryText },
  recentRow: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  recentText: { flex: 1, fontSize: typeSize.body, color: colors.text },
  group: { marginBottom: 24 },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  chips: { paddingBottom: 12 },
  chip: {
    minHeight: 36,
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
  },
  chipOn: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: typeSize.meta, fontWeight: "600", color: colors.text },
  chipTextOn: { color: colors.onPrimary },
  notice: { borderRadius: radius.row, backgroundColor: colors.warningSurface, padding: 16 },
  noticeText: { fontSize: typeSize.body, color: colors.warningText, textAlign: "center" },
  none: { alignItems: "center", paddingVertical: 40 },
  noneTitle: { textAlign: "center", fontSize: typeSize.headline, fontWeight: "600", color: colors.text },
  noneBody: { marginTop: 8, textAlign: "center", fontSize: typeSize.body, color: colors.muted },
  suggest: { marginTop: 20, flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 8 },
})
