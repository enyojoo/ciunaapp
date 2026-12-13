/**
 * Round flag images from [FlagCDN](https://flagcdn.com/) (free, no API key).
 * ISO 3166-1 alpha-2 codes, lowercase in the URL path.
 *
 * Width presets only — arbitrary widths like `w44` return 404.
 */
const FLAGCDN_WIDTHS = [20, 40, 80, 160, 320, 640] as const

function flagCdnWidthForDisplay(displaySizePx: number): number {
  const need = Math.max(20, Math.ceil(displaySizePx * 2))
  return FLAGCDN_WIDTHS.find((w) => w >= need) ?? 640
}

export function flagCdnPngUrl(iso3166Alpha2: string, displaySizePx: number): string | null {
  const cc = iso3166Alpha2.trim().toLowerCase()
  if (!/^[a-z]{2}$/.test(cc)) return null
  const w = flagCdnWidthForDisplay(displaySizePx)
  return `https://flagcdn.com/w${w}/${cc}.png`
}