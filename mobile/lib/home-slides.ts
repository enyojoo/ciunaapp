/**
 * Home hero (`HeroCard` in the design): a headline and one line. Statements, never a button or a label. Copy:
 * `home.slide.<id>.title|body`. Office will supply paid slides
 * later (`ad: true`, with an `href`).
 */
export type HomeSlideId = "send" | "community" | "language"

export interface HomeSlide {
  id: HomeSlideId
  /** Only paid or linked slides (later, from Office) open something; the whole slide is the tap target. */
  href?: string
  ad?: boolean
}

export const HOME_SLIDES: HomeSlide[] = [{ id: "send" }, { id: "community" }, { id: "language" }]
