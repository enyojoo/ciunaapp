"use client"
import * as React from "react"
import { ChevronDown, HelpCircle } from "@ciuna/ui-web"
import { Sheet, cn } from "@ciuna/ui-web"
import { useGuideText } from "@/lib/carrier-guides"

// Guide text is read through guideText(): Office overrides (GET /api/merchant/carrier-guides) win, else the built-in text in packages/shared
// (carrier-guides.ts). The RUSSIAN TEXT IS STILL A DRAFT for the owner to approve (decision D9).
export type GuideCarrier = "yandex" | "boxberry" | "own"
export const GUIDE_CARRIERS: GuideCarrier[] = ["yandex", "boxberry", "own"]
const STEPS: Record<GuideCarrier, number> = { yandex: 5, boxberry: 5, own: 4 }

/** One collapsed guide: a 48px row, then the lead, numbered steps and a note. The buyer paying the carrier directly is always stated. */
export function CarrierGuide({ carrier, open, onToggle, className }: { carrier: GuideCarrier; open?: boolean; onToggle?: () => void; className?: string }) {
  const t = useGuideText()
  const [own, setOwn] = React.useState(false)
  const isOpen = open ?? own
  const toggle = onToggle ?? (() => setOwn((v) => !v))
  const id = React.useId()
  return (
    <div className={cn("rounded-2xl border border-hairline bg-white", className)}>
      <button type="button" aria-expanded={isOpen} aria-controls={id} onClick={toggle} className="flex min-h-12 w-full items-center gap-3 rounded-2xl px-4 py-2 text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50">
        <HelpCircle className="size-5 shrink-0 text-primary-text" aria-hidden />
        <span className="min-w-0 flex-1 text-[15px] font-semibold text-ink">{t(`guide.${carrier}.title`)}</span>
        <ChevronDown className={cn("size-4 shrink-0 text-muted transition-transform", isOpen && "rotate-180")} aria-hidden />
      </button>
      {isOpen ? (
        <div id={id} className="space-y-3 border-t border-hairline px-4 py-4">
          <p className="text-[15px] text-ink">{t(`guide.${carrier}.lead`)}</p>
          <ol className="space-y-2.5">
            {Array.from({ length: STEPS[carrier] }, (_, i) => (
              <li key={i} className="flex gap-3 text-[15px] text-ink">
                <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded-full bg-neutral-surface text-xs font-bold tabular-nums text-neutral-text">{i + 1}</span>
                <span className="min-w-0 flex-1">{t(`guide.${carrier}.step${i + 1}`)}</span>
              </li>
            ))}
          </ol>
          <p className="rounded-xl bg-neutral-surface px-3 py-2.5 text-sm text-neutral-text">{t(`guide.${carrier}.note`)}</p>
        </div>
      ) : null}
    </div>
  )
}

/** "How to send an order": the three guides in a sheet, first one open, one open at a time. */
export function CarrierGuideSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useGuideText()
  const [which, setWhich] = React.useState<GuideCarrier | null>("yandex")
  React.useEffect(() => { if (open) setWhich("yandex") }, [open])
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={t("guide.sheet.title")} description={t("guide.sheet.help")}>
      <div className="space-y-3">
        {GUIDE_CARRIERS.map((c) => <CarrierGuide key={c} carrier={c} open={which === c} onToggle={() => setWhich(which === c ? null : c)} />)}
      </div>
    </Sheet>
  )
}
