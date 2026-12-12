/**
 * Home hero (`HeroCard` in the design): an eyebrow, a headline, one line, and for a slide that goes somewhere a small
 * button. Copy: `home.slide.<id>.eyebrow|title|body` and `.cta` when `href` is set. Office will supply paid slides
 * later (`ad: true`, with an `href`).
 */
export type HomeSlideId = "send" | "community" | "language"

export interface HomeSlide {
  id: HomeSlideId
  /** Slides with a destination show a button; the others are statements. */
  href?: string
  ad?: boolean
}

export const HOME_SLIDES: HomeSlide[] = [{ id: "send", href: "/send" }, { id: "community" }, { id: "language" }]
