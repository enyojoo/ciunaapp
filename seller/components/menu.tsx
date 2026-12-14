"use client"
import * as React from "react"
import { Dots, cn } from "@ciuna/ui-web"

export interface MenuItem { id: string; label: string; /** A hairline above this item. */ divider?: boolean; hint?: string; icon?: React.ElementType; tone?: "danger"; onSelect: () => void; disabled?: boolean }

/** A small action menu. The panel is fixed to the trigger so a scrolling table never clips it, and it flips up near the bottom edge. */
export function Menu({ label, items, trigger, align = "right", className }: { label: string; items: MenuItem[]; trigger?: React.ReactNode; align?: "left" | "right"; className?: string }) {
  const [open, setOpen] = React.useState(false)
  const [pos, setPos] = React.useState<{ top?: number; bottom?: number; left?: number; right?: number } | null>(null)
  const btn = React.useRef<HTMLButtonElement>(null)
  const panel = React.useRef<HTMLDivElement>(null)

  const show = () => {
    const r = btn.current?.getBoundingClientRect()
    if (!r) return
    const up = window.innerHeight - r.bottom < items.length * 44 + 24
    setPos({ ...(up ? { bottom: window.innerHeight - r.top + 6 } : { top: r.bottom + 6 }), ...(align === "right" ? { right: window.innerWidth - r.right } : { left: r.left }) })
    setOpen(true)
  }
  React.useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    const down = (e: MouseEvent) => { if (!panel.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) close() }
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { close(); btn.current?.focus() } }
    document.addEventListener("mousedown", down)
    document.addEventListener("keydown", key)
    window.addEventListener("resize", close)
    window.addEventListener("scroll", close, true)
    panel.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus()
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); window.removeEventListener("resize", close); window.removeEventListener("scroll", close, true) }
  }, [open])

  return (
    <>
      <button ref={btn} type="button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => (open ? setOpen(false) : show())} className={cn(trigger ? "" : "flex size-9 items-center justify-center rounded-full text-ink outline-none hover:bg-plate-quiet focus-visible:ring-[3px] focus-visible:ring-ring/50", className)}>
        {trigger ?? <Dots className="size-5" aria-hidden />}
      </button>
      {open && pos ? (
        <div ref={panel} role="menu" style={pos} className="fixed z-50 min-w-60 overflow-hidden rounded-[14px] border border-hairline bg-white py-1 shadow-float">
          {items.map((it) => (
            <button key={it.id} type="button" role="menuitem" disabled={it.disabled} onClick={() => { setOpen(false); it.onSelect() }} className={cn(it.divider && "border-t border-hairline", "flex min-h-11 w-full items-center gap-2.5 px-3.5 text-left text-sm font-semibold outline-none hover:bg-plate-quiet focus-visible:bg-plate-quiet disabled:opacity-50", it.tone === "danger" ? "text-destructive-text" : "text-ink")}>
              {it.icon ? <it.icon className="size-4 shrink-0" aria-hidden /> : null}
              {it.label}
            </button>
          ))}
        </div>
      ) : null}
    </>
  )
}
