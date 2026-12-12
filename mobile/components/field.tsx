import { type ReactNode } from "react"
import { CircleAlert } from "lucide-react-native"
import { StyleSheet, Text, View, type TextInputProps } from "react-native"
import { AppTextInput } from "@/components/app-text-input"
import { useInputFocusRing } from "@/lib/focused-input-box"
import { colors, radius, space, type as typeSize } from "@/lib/theme"

export function Field({
  label,
  error,
  hint,
  leading,
  trailing,
  onFocus,
  onBlur,
  ...props
}: TextInputProps & { label?: string; error?: string; hint?: string; leading?: ReactNode; trailing?: ReactNode }) {
  const { onFocus: ringFocus, onBlur: ringBlur, boxStyle } = useInputFocusRing()

  return (
    <View style={styles.wrap}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={[styles.box, error ? styles.boxError : null, boxStyle]}>
        {leading}
        <AppTextInput
          {...props}
          onFocus={(e) => {
            ringFocus()
            onFocus?.(e)
          }}
          onBlur={(e) => {
            ringBlur()
            onBlur?.(e)
          }}
          placeholderTextColor={colors.subtle}
          style={[styles.input, props.style]}
        />
        {trailing}
      </View>
      {error ? (
        <View style={styles.errorRow} accessibilityRole="alert">
          <CircleAlert size={14} color={colors.danger} strokeWidth={2} />
          <Text style={styles.error}>{error}</Text>
        </View>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  label: { marginBottom: 6, fontSize: 13, lineHeight: 18, fontWeight: "600", color: colors.text },
  box: {
    minHeight: space.tap,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.row,
    borderWidth: 1,
    borderColor: colors.inputEdge,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    gap: 8,
  },
  boxError: { borderColor: colors.danger },
  input: {
    flex: 1,
    minHeight: space.tap,
    paddingVertical: 12,
    fontSize: typeSize.body,
    color: colors.text,
  },
  errorRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 6 },
  error: { flex: 1, fontSize: typeSize.meta, color: colors.dangerText },
  hint: { marginTop: 6, fontSize: typeSize.meta, color: colors.muted },
})
