/**
 * A long full name shortened to its first and last name ("Samuel Enyojo Odiba" becomes "Samuel Odiba"), for headings, rows
 * and sentences. Pickers and bank details keep the full name, because the sender must be able to check it against the account.
 */
export function shortName(full: string | null | undefined): string {
  const words = String(full ?? "").trim().split(/\s+/).filter(Boolean)
  if (words.length <= 2) return words.join(" ")
  return `${words[0]} ${words[words.length - 1]}`
}
