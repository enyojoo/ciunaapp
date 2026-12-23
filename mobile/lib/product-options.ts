import type { OptionSelection, ProductOptionGroup, SelectedOption } from "@ciuna/shared"
import { hubProductEffectivePrice, roundMoney } from "@/lib/money"
import type { HubCartItem, HubProduct } from "@/lib/types"

/** A product's option groups ("Size", "Extras"). Empty before the API sends them, and for pay-any-amount items. */
export function productOptions(product: HubProduct | null | undefined): ProductOptionGroup[] {
  if (!product || product.pricing_type === "user_input" || !Array.isArray(product.options)) return []
  return product.options.filter((g) => g && Array.isArray(g.choices) && g.choices.length > 0)
}

/** Only picks that still exist, in the product's own order. */
export function cleanSelection(groups: ProductOptionGroup[], selection: OptionSelection[]): OptionSelection[] {
  const out: OptionSelection[] = []
  for (const g of groups) {
    const picked = selection.find((s) => s.groupId === g.id)?.choiceIds || []
    const choiceIds = g.choices.filter((c) => c.available !== false && picked.includes(c.id)).map((c) => c.id)
    if (choiceIds.length) out.push({ groupId: g.id, choiceIds })
  }
  return out
}

/** A single-choice group swaps; a multi-choice group stops at `max`. An optional single choice can be taken off again. */
export function toggleChoice(group: ProductOptionGroup, selection: OptionSelection[], choiceId: string): OptionSelection[] {
  const current = selection.find((s) => s.groupId === group.id)?.choiceIds || []
  let next: string[]
  if (current.includes(choiceId)) next = group.max === 1 && group.required ? current : current.filter((id) => id !== choiceId)
  else if (group.max === 1) next = [choiceId]
  else if (current.length >= group.max) next = current
  else next = [...current, choiceId]
  return [...selection.filter((s) => s.groupId !== group.id), ...(next.length ? [{ groupId: group.id, choiceIds: next }] : [])]
}

export function missingRequired(groups: ProductOptionGroup[], selection: OptionSelection[]): string[] {
  return groups.filter((g) => g.required && !selection.some((s) => s.groupId === g.id && s.choiceIds.length)).map((g) => g.id)
}

export function selectedOptions(groups: ProductOptionGroup[], selection: OptionSelection[]): SelectedOption[] {
  return groups.flatMap((g) => {
    const ids = selection.find((s) => s.groupId === g.id)?.choiceIds || []
    const choices = g.choices.filter((c) => ids.includes(c.id)).map((c) => ({ id: c.id, name: c.name, priceDelta: Number(c.priceDelta) || 0 }))
    return choices.length ? [{ groupId: g.id, groupName: g.name, choices }] : []
  })
}

export function optionsPrice(base: number, groups: ProductOptionGroup[], selection: OptionSelection[]): number {
  return roundMoney(base + selectedOptions(groups, selection).reduce((n, g) => n + g.choices.reduce((a, c) => a + c.priceDelta, 0), 0))
}

export function optionsLabel(selected: SelectedOption[] | null | undefined): string {
  return (selected || []).flatMap((g) => g.choices.map((c) => c.name)).join(", ")
}

export function toSelection(selected: SelectedOption[] | null | undefined): OptionSelection[] {
  return (selected || []).map((g) => ({ groupId: g.groupId, choiceIds: g.choices.map((c) => c.id) }))
}

/** The same picks give the same key whatever order they were tapped in; "" for none. */
export function selectionKey(selection: OptionSelection[] | null | undefined): string {
  return (selection || [])
    .filter((s) => s.choiceIds.length)
    .map((s) => `${s.groupId}=${[...s.choiceIds].sort().join(",")}`)
    .sort()
    .join(";")
}

/** One cart line: the product together with its picks. */
export const cartLineId = (item: Pick<HubCartItem, "hub_product_id" | "option_selection">) => `${item.hub_product_id}|${selectionKey(item.option_selection)}`

export function cartUnitPrice(item: HubCartItem): number {
  if (item.unit_price != null) return Number(item.unit_price)
  if (!item.product) return 0
  return optionsPrice(hubProductEffectivePrice(item.product), productOptions(item.product), item.option_selection || [])
}

export const OPTION_ERRORS = ["OPTION_REQUIRED", "OPTION_UNAVAILABLE", "OPTIONS_INVALID"]
