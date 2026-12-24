"use client"

import { Check, ChevronDown } from "lucide-react"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"

/**
 * The region Office is showing (design cards, top bar). Ciuna operates in one region today, so every list and number
 * is Russia's and there is nothing to filter. Add regions here when the data carries one.
 */
export const REGIONS = [{ code: "RU", name: "Russia", flag: "/flags/ru.svg" }]

export function RegionChip() {
  const region = REGIONS[0]
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="flex h-8 shrink-0 items-center gap-1.5 rounded-full border bg-card pl-2 pr-2.5 text-[13px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring" aria-label={`Region: ${region.name}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={region.flag} alt="" className="size-[18px] rounded-full object-cover" />
          <span className="hidden sm:inline">{region.name}</span>
          <ChevronDown className="size-3.5 text-muted-foreground" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="text-xs font-semibold text-muted-foreground">Region</DropdownMenuLabel>
        <DropdownMenuItem className="min-h-10">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={region.flag} alt="" className="size-[18px] rounded-full object-cover" />
          {region.name}
          <Check className="ml-auto" aria-hidden />
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <p className="px-2 py-1.5 text-xs text-muted-foreground">Ciuna runs in one region today, so Office shows all of it.</p>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
