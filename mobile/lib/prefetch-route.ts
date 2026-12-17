import type { Href } from "expo-router"
import { router } from "expo-router"

const warmed = new Set<string>()

/** Load a route's JS before the person taps through. Safe to call often. */
export function prefetchRoute(href: string | Href | null | undefined): void {
  if (href == null) return
  const key = typeof href === "string" ? href : JSON.stringify(href)
  if (!key || warmed.has(key)) return
  warmed.add(key)
  try {
    router.prefetch(href as Href)
  } catch {
    warmed.delete(key)
  }
}

const WARM_AFTER_MS = 180

/** After first paint, warm the screens people open from this one. */
export function schedulePrefetch(hrefs: readonly (string | Href)[]): () => void {
  const t = setTimeout(() => {
    for (const href of hrefs) prefetchRoute(href)
  }, WARM_AFTER_MS)
  return () => clearTimeout(t)
}
