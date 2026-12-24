import { shell } from "./shell"
import { people } from "./people"
import { merchants } from "./merchants"
import { hub } from "./hub"
import { money } from "./money"
import { settings } from "./settings"

/** Russian entries by area. A string, or [one, few, many] for counted text. */
export const RU: Record<string, string | string[]> = { ...shell, ...people, ...merchants, ...hub, ...money, ...settings }
