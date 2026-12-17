import type { Href } from "expo-router"
import { Button, type ButtonSize } from "@/components/ui/button"

/**
 * Legacy entry point kept so existing screens pick up the new button (press feedback, haptics, sizes) without a
 * rewrite. New code imports `Button` from `@/components/ui`.
 */
export function PrimaryButton({
  label,
  onPress,
  busy,
  disabled,
  variant = "primary",
  size,
  prefetch,
}: {
  label: string
  onPress?: () => void
  busy?: boolean
  disabled?: boolean
  variant?: "primary" | "secondary" | "ghost" | "danger"
  size?: ButtonSize
  prefetch?: string | Href | null
}) {
  return <Button label={label} onPress={onPress} busy={busy} disabled={disabled} variant={variant === "danger" ? "dangerGhost" : variant} size={size} prefetch={prefetch} />
}
