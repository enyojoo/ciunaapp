import type { ReactElement } from "react"

/**
 * Our own button in a native stack header. iOS 26 puts a glass circle behind every header item, which drew a second
 * ring around buttons that already have a shape (Back, Add). This shows the button alone. Android and web keep
 * reading `headerLeft` / `headerRight`, so set both.
 */
export function plainHeaderItem(element: ReactElement) {
  return () => [{ type: "custom" as const, element, hidesSharedBackground: true }]
}
