import { useEffect, useMemo, useState } from "react"
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native"
import { useTranslation } from "react-i18next"
import {
  dateKeyInZone,
  dayHasFreeSlot,
  formatSlotTime,
  groupSlotsByDay,
  nextFreeDay,
  zonesDiffer,
  type PickupSlot,
  type SlotDay,
} from "@ciuna/shared"
import { PrimaryButton } from "@/components/primary-button"
import type { ExpertSlot } from "@/lib/types"
import { haptic } from "@/lib/haptics"
import { colors, radius, type as typeSize } from "@/lib/theme"

type Day = { key: string; date: Date; slots: ExpertSlot[] }

/** UTC is what an unset expert zone falls back to, so it is not worth naming; a zone with the same offset as the phone adds nothing. */
function showExpertZone(zone: string | null | undefined, at: Date): zone is string {
  if (!zone || zone === "UTC" || zone === "Etc/UTC") return false
  try {
    const offset = (tz?: string) => new Intl.DateTimeFormat("en", { timeZoneName: "longOffset", ...(tz ? { timeZone: tz } : {}) }).formatToParts(at).find((p) => p.type === "timeZoneName")?.value
    return offset(zone) !== offset()
  } catch {
    return false
  }
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`

/** Short zone name for the device ("MSK", "GMT+3"), shown beside the times. */
function zoneName(locale: string, at: Date, timeZone?: string): string {
  try {
    const part = new Intl.DateTimeFormat(locale, { timeZoneName: "short", ...(timeZone ? { timeZone } : {}) })
      .formatToParts(at)
      .find((p) => p.type === "timeZoneName")
    return part?.value || Intl.DateTimeFormat().resolvedOptions().timeZone
  } catch {
    return ""
  }
}

type DayChip = { key: string; date: Date; tz?: string; full: boolean }

/** Horizontal date strip shared by the expert and pickup pickers. A full day is muted and says so. */
function DayStrip({ days, activeKey, onPick, locale, fullLabel }: { days: DayChip[]; activeKey: string; onPick: (key: string) => void; locale: string; fullLabel: string }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
      {days.map((d) => {
        const on = d.key === activeKey
        const tz = d.tz ? { timeZone: d.tz } : {}
        return (
          <Pressable
            key={d.key}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityHint={d.full ? fullLabel : undefined}
            onPress={() => {
              haptic.selection()
              onPick(d.key)
            }}
            style={[styles.day, d.full && styles.dayFull, on && styles.dayOn]}
          >
            <Text style={[styles.dayWeek, on && styles.dayTextOn]}>{d.date.toLocaleDateString(locale, { weekday: "short", ...tz })}</Text>
            <Text style={[styles.dayNum, d.full && styles.dayNumFull, on && styles.dayTextOn]}>{d.date.toLocaleDateString(locale, { day: "numeric", ...tz })}</Text>
            {d.full ? (
              <Text style={[styles.dayTag, on && styles.dayTextOn]} numberOfLines={1}>
                {fullLabel}
              </Text>
            ) : (
              <View style={[styles.dot, on && styles.dotOn]} />
            )}
          </Pressable>
        )
      })}
    </ScrollView>
  )
}

export type SlotPickerProps =
  | { variant?: "expert"; slots: ExpertSlot[]; loading?: boolean; onConfirm: (slotId: string) => void; expertZone?: string | null; /** Report the chosen slot to the screen, which shows its own sticky Continue bar. */ onChosen?: (slot: ExpertSlot | null) => void; hideConfirm?: boolean }
  | {
      variant: "pickup"
      slots: PickupSlot[]
      loading?: boolean
      /** IANA zone of the pickup point: the times, the days and the day labels are in it. */
      timeZone: string
      /** Point name and store, for the "Pickup at ..." line. */
      place: string
      /** Start (ISO) of the chosen slot, or empty. */
      selected: string
      onSelect: (start: string) => void
    }

/** Date strip, 3-column time grid and either a button that names the chosen time (expert) or an inline choice (pickup). */
export function SlotPicker(props: SlotPickerProps) {
  return props.variant === "pickup" ? <PickupSlotPicker {...props} /> : <ExpertSlotPicker {...props} />
}

/**
 * Expert variant. Times are shown in the customer's own zone. The expert's zone is named beside it when it differs.
 */
function ExpertSlotPicker({
  slots,
  loading,
  onConfirm,
  expertZone,
  onChosen,
  hideConfirm,
}: {
  slots: ExpertSlot[]
  loading?: boolean
  onConfirm: (slotId: string) => void
  /** IANA zone of the expert. When it differs from the device zone it is named beside the customer's. */
  expertZone?: string | null
  onChosen?: (slot: ExpertSlot | null) => void
  hideConfirm?: boolean
}) {
  const { t, i18n } = useTranslation("app")
  const locale = i18n.resolvedLanguage || i18n.language || "en"

  const days = useMemo<Day[]>(() => {
    const map = new Map<string, Day>()
    for (const s of [...slots].sort((a, b) => a.slot_start.localeCompare(b.slot_start))) {
      const d = new Date(s.slot_start)
      if (Number.isNaN(d.getTime())) continue
      const key = dayKey(d)
      const day = map.get(key) || { key, date: d, slots: [] }
      day.slots.push(s)
      map.set(key, day)
    }
    return [...map.values()]
  }, [slots])

  const open = (s: ExpertSlot) => !s.status || s.status === "open" || s.status === "available"
  const hasOpen = (d: Day) => d.slots.some(open)

  const [dayPick, setDayPick] = useState<string | null>(null)
  const [slotId, setSlotId] = useState<string | null>(null)
  // Land on the first day that still has a free time, not on a fully booked one.
  const firstOpenDay = days.find(hasOpen) || days[0]
  const activeDay = days.find((d) => d.key === dayPick) || firstOpenDay
  const chosen = activeDay?.slots.find((s) => s.id === slotId) || null
  const nextOpenDay = activeDay && !hasOpen(activeDay) ? days.find((d) => d.date > activeDay.date && hasOpen(d)) : undefined
  const openSlots = activeDay ? activeDay.slots.filter(open) : []
  useEffect(() => {
    onChosen?.(chosen)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chosen?.id])

  const time = (iso: string) => new Date(iso).toLocaleTimeString(locale, { hour: "numeric", minute: "2-digit" })

  if (loading) {
    return (
      <View style={styles.grid} accessibilityLabel={t("marketplace.loading")}>
        {Array.from({ length: 6 }).map((_, i) => (
          <View key={i} style={[styles.slot, styles.skeleton]} />
        ))}
      </View>
    )
  }
  if (!days.length || !activeDay) {
    return <Text style={styles.empty}>{t("marketplace.noSlots")}</Text>
  }

  return (
    <View style={styles.wrap}>
      <DayStrip
        days={days.map((d) => ({ key: d.key, date: d.date, full: !hasOpen(d) }))}
        activeKey={activeDay.key}
        locale={locale}
        fullLabel={t("experts.slots.dayFull", { defaultValue: "Full" })}
        onPick={(key) => {
          setDayPick(key)
          setSlotId(null)
        }}
      />

      <Text style={styles.dayLabel}>
        {activeDay.date.toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric" })}
      </Text>
      {openSlots.length > 0 ? (
        // Taken times are left out: a grid of struck-through buttons reads as broken, not as booked.
        <View style={styles.grid}>
          {openSlots.map((s) => {
            const on = s.id === slotId
            return (
              <Pressable
                key={s.id}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                onPress={() => {
                  haptic.selection()
                  setSlotId(s.id)
                }}
                style={[styles.slot, on && styles.slotOn]}
              >
                <Text style={[styles.slotText, on && styles.slotTextOn]}>{time(s.slot_start)}</Text>
              </Pressable>
            )
          })}
        </View>
      ) : (
        <View style={styles.noneLeft}>
          <Text style={styles.empty}>{t("experts.slots.noneLeft", { defaultValue: "No times left on this day." })}</Text>
          {nextOpenDay ? (
            <Pressable
              accessibilityRole="button"
              hitSlop={8}
              onPress={() => {
                setDayPick(nextOpenDay.key)
                setSlotId(null)
              }}
            >
              <Text style={styles.jump}>
                {t("experts.slots.jumpNext", {
                  day: nextOpenDay.date.toLocaleDateString(locale, { weekday: "short", month: "short", day: "numeric" }),
                  defaultValue: "Next available: {{day}}",
                })}
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}

      <Text style={styles.zone}>
        {t("experts.slots.timezone", { zone: zoneName(locale, new Date(activeDay.date)), defaultValue: "Times shown in your time zone ({{zone}})" })}
        {showExpertZone(expertZone, activeDay.date)
          ? " · " +
            t("experts.slots.expertZone", {
              place: expertZone.split("/").pop()?.replace(/_/g, " ") || expertZone,
              zone: zoneName(locale, new Date(activeDay.date), expertZone),
              defaultValue: "Expert in {{place}} ({{zone}})",
            })
          : ""}
      </Text>

      {hideConfirm ? null : <PrimaryButton
        label={
          chosen
            ? t("experts.slots.book", { time: time(chosen.slot_start), defaultValue: "Book {{time}}" })
            : t("experts.slots.pickTime", { defaultValue: "Choose a time" })
        }
        disabled={!chosen}
        onPress={() => chosen && onConfirm(chosen.id)}
      />}
    </View>
  )
}

/**
 * Pickup variant: the point's days and times, in the point's zone, 24-hour. Full times stay in the grid, struck through
 * and marked Full. The choice is inline: the checkout's own button names the time.
 */
function PickupSlotPicker({
  slots,
  loading,
  timeZone,
  place,
  selected,
  onSelect,
}: {
  slots: PickupSlot[]
  loading?: boolean
  timeZone: string
  place: string
  selected: string
  onSelect: (start: string) => void
}) {
  const { t, i18n } = useTranslation("app")
  const locale = i18n.resolvedLanguage || i18n.language || "en"
  const days = useMemo<SlotDay[]>(() => groupSlotsByDay(slots, timeZone), [slots, timeZone])
  const [dayPick, setDayPick] = useState<string | null>(null)
  const selectedDay = selected ? days.find((d) => d.slots.some((x) => x.start === selected)) : undefined
  // Land on the chosen time's day, else the first day that still has a free time.
  const activeDay = days.find((d) => d.key === dayPick) || selectedDay || days.find(dayHasFreeSlot) || days[0]
  const device = Intl.DateTimeFormat().resolvedOptions().timeZone
  const zoneAt = activeDay ? new Date(activeDay.slots[0]?.start || activeDay.labelAt) : new Date()
  const short = (tz: string) => zoneName(locale, zoneAt, tz)
  const differs = zonesDiffer(timeZone, device, zoneAt)
  const chosen = selected ? slots.find((x) => x.start === selected) : undefined
  const dayText = (d: SlotDay, opts: Intl.DateTimeFormatOptions) => d.labelAt.toLocaleDateString(locale, { ...opts, timeZone: "UTC" })

  if (loading) {
    return (
      <View style={styles.grid} accessibilityLabel={t("marketplace.loading")}>
        {Array.from({ length: 6 }).map((_, i) => (
          <View key={i} style={[styles.slot, styles.skeleton]} />
        ))}
      </View>
    )
  }
  if (!days.length || !activeDay) {
    return (
      <View style={styles.noneLeft}>
        <Text style={styles.msgTitle}>{t("marketplace.slots.none", { defaultValue: "No pickup times are available right now." })}</Text>
        <Text style={styles.empty}>{t("marketplace.slots.noneBody", { defaultValue: "Try again later, or choose another way to get your order." })}</Text>
      </View>
    )
  }

  const todayKey = dateKeyToday(timeZone)
  const next = nextFreeDay(days, activeDay.key)
  const closed = activeDay.slots.length === 0
  const allFull = !closed && !dayHasFreeSlot(activeDay)
  const dateText = dayText(activeDay, { weekday: "long", month: "long", day: "numeric" })
  const dayLabel =
    activeDay.key === todayKey
      ? t("marketplace.slots.today", { date: dateText, defaultValue: "Today, {{date}}" })
      : activeDay.key === dateKeyTomorrow(timeZone)
        ? t("marketplace.slots.tomorrow", { date: dateText, defaultValue: "Tomorrow, {{date}}" })
        : dateText
  const nextText = next ? dayText(next, { weekday: "long", month: "long", day: "numeric" }) : ""
  const firstNext = next?.slots.find((x) => x.available)
  const jump = next ? (
    <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setDayPick(next.key)} style={styles.jumpBtn}>
      <Text style={styles.jump}>{t("marketplace.slots.showDay", { day: nextText, defaultValue: "Show {{day}}" })}</Text>
    </Pressable>
  ) : null

  return (
    <View style={styles.wrap}>
      <View style={styles.head}>
        <Text style={styles.headTitle}>{t("marketplace.slots.title", { defaultValue: "Choose a time" })}</Text>
        <Text style={styles.sub}>{t("marketplace.slots.forPoint", { place, defaultValue: "Pickup at {{place}}" })}</Text>
      </View>
      <DayStrip
        days={days.map((d) => ({ key: d.key, date: d.labelAt, tz: "UTC", full: !dayHasFreeSlot(d) }))}
        activeKey={activeDay.key}
        locale={locale}
        fullLabel={t("marketplace.slots.full", { defaultValue: "Full" })}
        onPick={setDayPick}
      />
      <Text style={styles.dayLabel}>{dayLabel}</Text>
      {closed ? (
        <View style={styles.noneLeft}>
          <Text style={styles.msgTitle}>
            {t("marketplace.slots.closedDay", { day: dayText(activeDay, { weekday: "long" }), defaultValue: "Closed on {{day}}" })}
          </Text>
          {next ? (
            <Text style={styles.empty}>
              {t("marketplace.slots.nextOpen", { day: nextText, time: firstNext ? formatSlotTime(firstNext.start, timeZone) : "", defaultValue: "The next open day is {{day}}. First time {{time}}." })}
            </Text>
          ) : null}
          {jump}
        </View>
      ) : (
        <>
          <View style={styles.grid}>
            {activeDay.slots.map((s) => {
              const on = s.start === selected
              const time = formatSlotTime(s.start, timeZone)
              if (!s.available) {
                return (
                  <View
                    key={s.start}
                    accessible
                    accessibilityRole="button"
                    accessibilityState={{ disabled: true }}
                    accessibilityLabel={`${time}, ${t("marketplace.slots.full", { defaultValue: "Full" })}`}
                    style={[styles.slot, styles.slotFull]}
                  >
                    <Text style={styles.slotStruck}>{time}</Text>
                    <Text style={styles.slotFullTag}>{t("marketplace.slots.full", { defaultValue: "Full" })}</Text>
                  </View>
                )
              }
              return (
                <Pressable
                  key={s.start}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => {
                    haptic.selection()
                    onSelect(s.start)
                  }}
                  style={[styles.slot, on && styles.slotOn]}
                >
                  <Text style={[styles.slotText, on && styles.slotTextOn]}>{time}</Text>
                </Pressable>
              )
            })}
          </View>
          {allFull ? (
            <View style={styles.noneLeft}>
              <Text style={styles.msgTitle}>{t("marketplace.slots.allFull", { defaultValue: "All times are full on this day" })}</Text>
              {next ? <Text style={styles.empty}>{t("marketplace.slots.allFullNext", { day: nextText, defaultValue: "Next day with free times: {{day}}." })}</Text> : null}
              {jump}
            </View>
          ) : null}
        </>
      )}
      <Text style={styles.zone}>
        {differs
          ? t("marketplace.slots.zonePoint", { point: short(timeZone), zone: short(device), defaultValue: "Times shown in the pickup point’s time zone ({{point}}). Your phone is on {{zone}}." }) +
            (chosen
              ? " " +
                t("marketplace.slots.zoneConvert", {
                  theirs: formatSlotTime(chosen.start, timeZone),
                  mine: new Date(chosen.start).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
                  defaultValue: "{{theirs}} at the point is {{mine}} for you.",
                })
              : "")
          : t("marketplace.slots.zoneSame", { zone: short(timeZone), defaultValue: "Times shown in {{zone}}, the same as your phone." })}
      </Text>
    </View>
  )
}

const dateKeyToday = (tz: string) => dateKeyInZone(Date.now(), tz)
const dateKeyTomorrow = (tz: string) => dateKeyInZone(Date.now() + 86400000, tz)

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  strip: { gap: 8 },
  day: {
    width: 56,
    minHeight: 72,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
  },
  dayOn: { backgroundColor: colors.selected, borderColor: colors.selected },
  dayFull: { backgroundColor: colors.paper },
  dayNumFull: { color: colors.subtle },
  dayTag: { fontSize: typeSize.caption, fontWeight: "600", color: colors.muted },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.success, marginTop: 2 },
  dotOn: { backgroundColor: colors.onSelected },
  dayWeek: { fontSize: typeSize.caption, fontWeight: "600", color: colors.muted },
  dayNum: { fontSize: typeSize.headline, fontWeight: "700", color: colors.text },
  dayTextOn: { color: colors.onSelected },
  dayLabel: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  slot: {
    width: "31.5%",
    minHeight: 48,
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  slotOn: { backgroundColor: colors.selected, borderColor: colors.selected },
  slotText: { fontSize: typeSize.body, fontWeight: "600", color: colors.text, fontVariant: ["tabular-nums"] },
  slotTextOn: { color: colors.onSelected },
  skeleton: { backgroundColor: colors.paper, borderColor: colors.paper },
  zone: { fontSize: typeSize.meta, color: colors.muted },
  empty: { fontSize: typeSize.body, color: colors.muted },
  noneLeft: { gap: 8, paddingVertical: 8 },
  jump: { fontSize: typeSize.body, fontWeight: "600", color: colors.primaryText },
  jumpBtn: { minHeight: 48, justifyContent: "center", alignSelf: "flex-start" },
  head: { gap: 2 },
  headTitle: { fontSize: typeSize.label, fontWeight: "700", color: colors.text },
  sub: { fontSize: typeSize.meta, color: colors.muted },
  msgTitle: { fontSize: typeSize.body, fontWeight: "600", color: colors.text },
  slotFull: { backgroundColor: colors.neutralSurface, borderColor: colors.border, gap: 0 },
  slotStruck: { fontSize: typeSize.body, fontWeight: "600", color: colors.muted, textDecorationLine: "line-through", fontVariant: ["tabular-nums"] },
  slotFullTag: { fontSize: typeSize.caption, fontWeight: "600", color: colors.muted },
})
