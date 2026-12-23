/**
 * Product options (size, extras). Stored on hub_products.options; the customer's picks are validated here and priced
 * from the stored product, never from what the client sends.
 */
import { createHash } from "node:crypto"
import type { OptionSelection, ProductOptionGroup, SelectedOption } from "@ciuna/shared"

export class OptionError extends Error {
  constructor(public code: "OPTIONS_INVALID" | "OPTION_REQUIRED" | "OPTION_UNAVAILABLE") {
    super(code)
  }
}

export const MAX_GROUPS = 10
export const MAX_CHOICES = 30
const ID = /^[a-zA-Z0-9_-]{1,40}$/

function need(condition: unknown, code: OptionError["code"] = "OPTIONS_INVALID"): asserts condition {
  if (!condition) throw new OptionError(code)
}
const name = (v: unknown) => {
  const s = String(v ?? "").trim()
  need(s.length >= 1 && s.length <= 60)
  return s
}
const money = (v: number) => Math.round(v * 100) / 100
const shortId = () => Math.random().toString(36).slice(2, 10)

/** Validates what a seller sends. Missing ids are generated; keep the returned ids on later edits. */
export function parseOptions(input: unknown, basePrice: number | null): ProductOptionGroup[] {
  if (input == null) return []
  need(Array.isArray(input) && input.length <= MAX_GROUPS)
  const groupIds = new Set<string>()
  const groups = (input as any[]).map((g) => {
    need(g && typeof g === "object")
    const id = g.id == null ? shortId() : String(g.id)
    need(ID.test(id) && !groupIds.has(id))
    groupIds.add(id)
    need(Array.isArray(g.choices) && g.choices.length >= 1 && g.choices.length <= MAX_CHOICES)
    const choiceIds = new Set<string>()
    const choices = (g.choices as any[]).map((c) => {
      need(c && typeof c === "object")
      const cid = c.id == null ? shortId() : String(c.id)
      need(ID.test(cid) && !choiceIds.has(cid))
      choiceIds.add(cid)
      const delta = Number(c.priceDelta ?? 0)
      need(Number.isFinite(delta) && Math.abs(delta) < 1e9 && money(delta) === delta)
      return { id: cid, name: name(c.name), priceDelta: delta, available: c.available !== false }
    })
    const max = Number(g.max ?? 1)
    need(Number.isInteger(max) && max >= 1 && max <= choices.length)
    return { id, name: name(g.name), required: g.required === true, max, choices }
  })
  if (groups.length) {
    need(basePrice != null && basePrice > 0)
    // The cheapest possible selection must still cost something.
    const lowest = groups.reduce((sum, g) => {
      const deltas = g.choices.map((c) => c.priceDelta).sort((a, b) => a - b)
      const cheap = deltas.slice(0, g.max).filter((d) => d < 0)
      const forced = g.required && !cheap.length ? deltas[0]! : 0
      return sum + cheap.reduce((a, b) => a + b, 0) + forced
    }, basePrice!)
    need(lowest > 0)
  }
  return groups
}

export interface PickedOptions {
  /** Identifies this combination; "" when nothing is picked. */
  key: string
  delta: number
  selected: SelectedOption[]
  selection: OptionSelection[]
}

/** Checks a customer's picks against the product's options as they are now. */
export function pickOptions(options: unknown, selection: unknown): PickedOptions {
  const groups = (Array.isArray(options) ? options : []) as ProductOptionGroup[]
  const picks = selection == null ? [] : selection
  need(Array.isArray(picks) && picks.length <= MAX_GROUPS)
  const byGroup = new Map<string, string[]>()
  for (const p of picks as any[]) {
    need(p && typeof p.groupId === "string" && Array.isArray(p.choiceIds) && p.choiceIds.every((c: unknown) => typeof c === "string"))
    need(!byGroup.has(p.groupId) && groups.some((g) => g.id === p.groupId), "OPTION_UNAVAILABLE")
    byGroup.set(p.groupId, p.choiceIds)
  }
  let delta = 0
  const selected: SelectedOption[] = []
  const clean: OptionSelection[] = []
  for (const g of groups) {
    const ids = [...new Set(byGroup.get(g.id) || [])]
    need(ids.length > 0 || !g.required, "OPTION_REQUIRED")
    if (!ids.length) continue
    need(ids.length <= g.max)
    need(ids.every((id) => g.choices.some((c) => c.id === id && c.available !== false)), "OPTION_UNAVAILABLE")
    const choices = g.choices.filter((c) => ids.includes(c.id))
    delta += choices.reduce((a, c) => a + Number(c.priceDelta), 0)
    selected.push({ groupId: g.id, groupName: g.name, choices: choices.map((c) => ({ id: c.id, name: c.name, priceDelta: Number(c.priceDelta) })) })
    clean.push({ groupId: g.id, choiceIds: choices.map((c) => c.id) })
  }
  clean.sort((a, b) => a.groupId.localeCompare(b.groupId))
  const key = clean.length ? createHash("sha256").update(JSON.stringify(clean.map((c) => [c.groupId, [...c.choiceIds].sort()]))).digest("hex").slice(0, 16) : ""
  return { key, delta: money(delta), selected, selection: clean }
}

/** "Large, Extra cheese": added to the line title so every existing screen and email shows the picks. */
export const optionsLabel = (selected: SelectedOption[]) => selected.flatMap((s) => s.choices.map((c) => c.name)).join(", ")
