import { useEffect, useRef } from "react"
import { AccessibilityInfo, Animated, Platform, Pressable, StyleSheet, Text, View } from "react-native"
import { Delete } from "@/components/ui/line-icons"
import { Icon } from "@/components/ui/icon"
import { haptic } from "@/lib/haptics"
import { colors, radius, type as typeSize } from "@/lib/theme"

export const PIN_LEN = 4

const ROWS: (string | "backspace" | null)[][] = [
  ["1", "2", "3"],
  ["4", "5", "6"],
  ["7", "8", "9"],
  [null, "0", "backspace"],
]

export function PinDots({ digits, length = PIN_LEN, error }: { digits: string; length?: number; error?: boolean }) {
  const shake = useRef(new Animated.Value(0)).current
  useEffect(() => {
    if (!error) return
    haptic.warning()
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (reduce) return
      Animated.sequence(
        [-10, 10, -7, 7, -3, 0].map((toValue) => Animated.timing(shake, { toValue, duration: 50, useNativeDriver: Platform.OS !== "web" })),
      ).start()
    })
  }, [error, shake])
  return (
    <Animated.View style={[styles.dots, { transform: [{ translateX: shake }] }]}>
      {Array.from({ length }).map((_, i) => {
        const filled = i < digits.length
        const active = i === digits.length
        return (
          <View key={i} style={[styles.dot, (filled || active) && styles.dotActive, error && styles.dotError]}>
            {filled ? <View style={[styles.dotFill, error && styles.dotFillError]} /> : null}
          </View>
        )
      })}
    </Animated.View>
  )
}

export function PinKeypad({
  onDigit,
  onBackspace,
  onBiometric,
  disabled,
}: {
  onDigit: (d: string) => void
  onBackspace: () => void
  /** Shows the Face ID or fingerprint key in the empty corner when set. */
  onBiometric?: () => void
  disabled?: boolean
}) {
  return (
    <View style={styles.pad}>
      {ROWS.map((row, ri) => (
        <View key={ri} style={styles.padRow}>
          {row.map((cell, ci) => {
            if (cell === null) {
              return onBiometric ? (
                <View key={`${ri}-${ci}`} style={styles.keyWrap}>
                  <Pressable onPress={onBiometric} onPressIn={haptic.light} disabled={disabled} style={({ pressed }) => [styles.key, pressed && styles.keyPressed]} accessibilityRole="button" accessibilityLabel="Face ID or fingerprint">
                    <Icon name="face" size={26} color={colors.primaryText} />
                  </Pressable>
                </View>
              ) : (
                <View key={`${ri}-${ci}`} style={styles.keyWrap} />
              )
            }
            if (cell === "backspace") {
              return (
                <View key={`${ri}-${ci}`} style={styles.keyWrap}>
                  <Pressable onPress={onBackspace} onPressIn={haptic.light} disabled={disabled} style={({ pressed }) => [styles.key, pressed && styles.keyPressed]} accessibilityRole="button" accessibilityLabel="Delete">
                    <Icon name="backspace" size={22} color={colors.text} />
                  </Pressable>
                </View>
              )
            }
            return (
              <View key={`${ri}-${ci}`} style={styles.keyWrap}>
                <Pressable onPress={() => onDigit(cell)} onPressIn={haptic.light} disabled={disabled} accessibilityRole="button" style={({ pressed }) => [styles.key, styles.keyFill, pressed && styles.keyPressed]}>
                  <Text style={styles.keyText}>{cell}</Text>
                </Pressable>
              </View>
            )
          })}
        </View>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  dotError: { borderColor: colors.danger },
  dotFillError: { backgroundColor: colors.danger },
  dots: { marginTop: 40, flexDirection: "row", justifyContent: "center", gap: 12 },
  dot: {
    height: 48,
    width: 44,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 8,
    borderWidth: 2,
    borderColor: colors.border,
  },
  dotActive: { borderColor: colors.primary },
  dotFill: { height: 10, width: 10, borderRadius: 5, backgroundColor: colors.text },
  pad: { marginTop: "auto", width: "100%", maxWidth: 360, alignSelf: "center", gap: 12, paddingBottom: 8, paddingTop: 32 },
  padRow: { flexDirection: "row", gap: 12 },
  keyWrap: { flex: 1, alignItems: "center" },
  key: { height: 72, width: 72, borderRadius: 36, alignItems: "center", justifyContent: "center" },
  keyPressed: { backgroundColor: colors.fill },
  keyFill: { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  keyText: { fontSize: typeSize.title, fontWeight: "600", color: colors.text },
})
