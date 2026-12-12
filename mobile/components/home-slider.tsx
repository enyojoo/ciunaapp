import { useEffect, useRef, useState } from "react"
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from "react-native"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { designColors } from "@ciuna/shared/design"
import { Button } from "@/components/ui/button"
import { onestFor } from "@/lib/fonts"
import type { HomeSlide } from "@/lib/home-slides"
import { radius, space, type as typeSize } from "@/lib/theme"

const AUTO_MS = 6000
const RESUME_MS = 8000
/** `HeroCard` on Home: min-height 176. */
const HERO_HEIGHT = 176

/** Kept for callers that size content under the hero. */
export function bannerHeight(_windowHeight: number): number {
  return HERO_HEIGHT
}

/** The Ciuna mark (four dots) drawn large and quiet in the corner, as in the design (150px, hero-line, offset right/top). */
function Mark() {
  return (
    <View style={styles.mark} pointerEvents="none">
      {[0, 1, 2, 3].map((i) => (
        <View key={i} style={styles.markDot} />
      ))}
    </View>
  )
}

export function HomeSlider({ slides }: { slides: HomeSlide[] }) {
  const { t } = useTranslation("app")
  const router = useRouter()
  const { width } = useWindowDimensions()
  // The page is the frame's own width, so each swipe or auto-advance lands one whole slide in view.
  const [frameWidth, setFrameWidth] = useState(0)
  const page = frameWidth || width - space.page * 2
  const [index, setIndex] = useState(0)
  const listRef = useRef<FlatList<HomeSlide>>(null)
  const pausedUntil = useRef(0)
  const touching = useRef(false)

  useEffect(() => {
    if (slides.length < 2) return
    const timer = setInterval(() => {
      if (touching.current || Date.now() < pausedUntil.current) return
      setIndex((cur) => {
        const next = (cur + 1) % slides.length
        listRef.current?.scrollToOffset({ offset: next * page, animated: true })
        return next
      })
    }, AUTO_MS)
    return () => clearInterval(timer)
  }, [slides.length, page])

  useEffect(() => {
    if (index >= slides.length) setIndex(0)
  }, [index, slides.length])

  const onMomentumEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.round(e.nativeEvent.contentOffset.x / page)
    setIndex(Math.max(0, Math.min(slides.length - 1, i)))
  }
  if (slides.length === 0) return null

  return (
    <View style={styles.wrap}>
      <View style={styles.frame} onLayout={(e) => setFrameWidth(Math.round(e.nativeEvent.layout.width))}>
        {frameWidth > 0 ? (
          <FlatList
            ref={listRef}
            data={slides}
            keyExtractor={(s) => s.id}
            horizontal
            pagingEnabled
            disableIntervalMomentum
            decelerationRate="fast"
            bounces={false}
            showsHorizontalScrollIndicator={false}
            onScrollBeginDrag={() => {
              touching.current = true
            }}
            onScrollEndDrag={() => {
              touching.current = false
              pausedUntil.current = Date.now() + RESUME_MS
            }}
            onMomentumScrollEnd={onMomentumEnd}
            getItemLayout={(_, i) => ({ length: page, offset: page * i, index: i })}
            renderItem={({ item }) => {
              const eyebrow = t(`home.slide.${item.id}.eyebrow`)
              const title = t(`home.slide.${item.id}.title`)
              const body = t(`home.slide.${item.id}.body`)
              const href = item.href
              return (
                <View style={[styles.slide, { width: page }]} accessible accessibilityLabel={`${title}. ${body}`}>
                  <Mark />
                  <Text style={styles.eyebrow}>{eyebrow}</Text>
                  <Text style={styles.title}>{title}</Text>
                  <Text style={styles.body}>{body}</Text>
                  {href ? (
                    <Button size="sm" fullWidth={false} label={t(`home.slide.${item.id}.cta`)} onPress={() => router.push(href as never)} />
                  ) : null}
                  {item.ad ? (
                    <View style={styles.adLabel}>
                      <Text style={styles.adText}>{t("home.slide.adLabel", { defaultValue: "Ad" })}</Text>
                    </View>
                  ) : null}
                </View>
              )
            }}
          />
        ) : null}
        {slides.length > 1 ? (
          <View style={styles.dots} pointerEvents="box-none">
            {slides.map((s, i) => (
              <Pressable
                key={s.id}
                onPress={() => {
                  listRef.current?.scrollToOffset({ offset: i * page, animated: true })
                  setIndex(i)
                  pausedUntil.current = Date.now() + RESUME_MS
                }}
                hitSlop={8}
                accessibilityLabel={t("home.slide.position", { defaultValue: "Slide {{n}} of {{total}}", n: i + 1, total: slides.length })}
              >
                <View style={[styles.dot, i === index && styles.dotOn]} />
              </Pressable>
            ))}
          </View>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.page, marginBottom: 16 },
  frame: { borderRadius: radius.hero, overflow: "hidden", backgroundColor: designColors.hero, minHeight: HERO_HEIGHT },
  slide: { minHeight: HERO_HEIGHT, padding: space.xl, overflow: "hidden", alignItems: "flex-start" },
  eyebrow: { fontSize: 12, fontWeight: "600", letterSpacing: 0.48, textTransform: "uppercase", color: designColors.onHeroMuted, marginBottom: 8, fontFamily: onestFor("600") },
  title: { fontSize: 24, lineHeight: 30, fontWeight: "700", letterSpacing: -0.24, color: designColors.onHero, maxWidth: 215, fontFamily: onestFor("700") },
  body: { fontSize: 14, lineHeight: 20, color: designColors.onHeroMuted, marginTop: 8, marginBottom: 16, maxWidth: 230, fontFamily: onestFor("400") },
  mark: { position: "absolute", right: -64, top: -56, width: 150, height: 150, flexDirection: "row", flexWrap: "wrap", gap: 10 },
  markDot: { width: 70, height: 70, borderRadius: 35, backgroundColor: designColors.heroLine },
  adLabel: { position: "absolute", right: 14, top: 14, backgroundColor: "rgba(255,255,255,0.92)", borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 },
  adText: { fontSize: typeSize.caption, fontWeight: "600", letterSpacing: 0.6, textTransform: "uppercase", color: designColors.hero },
  dots: { position: "absolute", right: 18, bottom: 16, flexDirection: "row", alignItems: "center", gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: designColors.heroLine },
  dotOn: { width: 18, backgroundColor: designColors.heroAccent },
})
