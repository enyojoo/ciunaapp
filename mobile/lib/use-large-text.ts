import { useWindowDimensions } from "react-native"

/**
 * True when text is big for the space: a large system text size, or a very narrow screen (display zoom, small phones at
 * large text). Layouts reflow then instead of squeezing words or pushing things off the edge (design card MobileLargeText).
 */
export function useLargeText(): boolean {
  const { width, fontScale } = useWindowDimensions()
  return fontScale > 1.35 || width / fontScale < 300
}
