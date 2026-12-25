import { designColors } from "./tokens.generated"

/** A service line's drawn icon (24px grid, stroked, round caps) and its tint. Used by the app's Home and by Office. */
export interface ServiceLineArt { icon: string; path: string; bg: string; fg: string }

const ART: Record<string, ServiceLineArt> = {
  food: { icon: "food", bg: designColors.lineFood, fg: designColors.lineFoodText, path: "M7 3v8a2 2 0 0 0 2 2v8M11 3v8M7 7h4M17 21V3c-2 1-3.5 4-3.5 8H17" },
  mart: { icon: "bag", bg: designColors.lineMart, fg: designColors.lineMartText, path: "M5 8h14l-1 12H6zM9 8V7a3 3 0 0 1 6 0v1" },
  send: { icon: "send", bg: designColors.lineSend, fg: designColors.lineSendText, path: "M4 12 20 4l-5 16-3.5-6.5z" },
  assistant: { icon: "parcel", bg: designColors.lineAssistant, fg: designColors.lineAssistantText, path: "M3.5 9.5h11v9.8h-11zM7.3 9.5v3h3.4v-3M9 6.5v-3h7.5l4 4V17H17.5M16.5 3.5v4h4" },
  experts: { icon: "expert", bg: designColors.lineExperts, fg: designColors.lineExpertsText, path: "M12 12a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM5 20a7 7 0 0 1 14 0M17 5.5l1.2 1.2L20.5 4" },
  insurance: { icon: "umbrella", bg: designColors.lineInsurance, fg: designColors.lineInsuranceText, path: "M12 3.5v1M3.5 12.5a8.5 8 0 0 1 17 0c-1.4-1.3-4.2-1.3-5.6 0-1.5-1.3-4.3-1.3-5.8 0-1.4-1.3-4.2-1.3-5.6 0zM12 11.6v6.9a2 2 0 0 0 4 0" },
  experiences: { icon: "mountains", bg: designColors.lineExperiences, fg: designColors.lineExperiencesText, path: "M2.5 19.5 9 8.5l3.7 6.2M10.8 19.5l4.9-7.6 5.8 7.6zM2.5 19.5h8.3M17.3 8a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM7.2 11.6l1.8 1.2 1.6-1.4" },
  "gift-packs": { icon: "giftpack", bg: designColors.lineGifts, fg: designColors.lineGiftsText, path: "M4 13.5h16V20a.5.5 0 0 1-.5.5h-15A.5.5 0 0 1 4 20zM6.5 8h11v5.5h-11zM12 8v12.5M12 8C11 4.9 7.7 4 7.7 6.2 7.7 7.7 10 8 12 8zM12 8c1-3.1 4.3-4 4.3-1.8C16.3 7.7 14 8 12 8z" },
  move: { icon: "ride", bg: designColors.lineMove, fg: designColors.lineMoveText, path: "M3 17.5v-3.2a2 2 0 0 1 1.5-1.9l1.3-.4 1.6-2.7a2 2 0 0 1 1.7-1h5.3a2 2 0 0 1 1.6.8l2.2 2.9 1.4.4a2 2 0 0 1 1.4 1.9v3.2h-2M15 17.5H9M5 17.5H3M7 19.3a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM17 19.3a1.8 1.8 0 1 0 0-3.6 1.8 1.8 0 0 0 0 3.6zM6 12h12M9 8.3V4h6v4.3" },
  home: { icon: "rental", bg: designColors.lineHome, fg: designColors.lineHomeText, path: "M4 11 12 4.5l8 6.5v8a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1zM12 13.2a1.9 1.9 0 1 0 0-3.8 1.9 1.9 0 0 0 0 3.8zM12 13.2v4M12 15.6h1.8" },
}

/** Null for a line without its own drawing: callers show a neutral one. */
export function serviceLineArt(slug: string): ServiceLineArt | null {
  const key = slug.trim().toLowerCase().replace(/_/g, "-")
  return (Object.prototype.hasOwnProperty.call(ART, key) ? ART[key] : key === "send-money" ? ART.send : null) ?? null
}
