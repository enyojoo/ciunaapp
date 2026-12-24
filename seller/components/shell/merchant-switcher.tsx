"use client"
import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Check, ChevronsUpDown, FileText, Globe, LogOut, Plus, Store } from "@ciuna/ui-web"
import { Sheet, cn } from "@ciuna/ui-web"
import { useSeller, type SellerMerchant } from "@/lib/session"
import { useT } from "@/lib/i18n"
import { Menu, type MenuItem } from "@/components/menu"
import { RegionLanguageSheet } from "@/components/region-language"
import { LEGAL_URLS } from "@/lib/legal-links"

function Tile({ m, size = "size-9" }: { m: Pick<SellerMerchant, "logo_url" | "display_name" | "type">; size?: string }) {
  const shape = m.type === "expert" ? "rounded-full" : "rounded-lg"
  return m.logo_url
    ? <img src={m.logo_url} alt="" className={cn(size, "shrink-0 object-cover", shape)} />
    : <span aria-hidden className={cn(size, "flex shrink-0 items-center justify-center bg-primary text-sm font-bold text-primary-foreground", shape)}>{m.display_name.slice(0, 1).toUpperCase()}</span>
}

/** Business, "Type · Role", chevron when there is more than one. Opens a list with the current business checked and an Add a business row. */
export function MerchantSwitcher({ compact, rail }: { compact?: boolean; /** From 768px to 1023px the sidebar is an icon rail: show only the tile. */ rail?: boolean }) {
  const { me, merchant, setMerchantId } = useSeller()
  const { t } = useT()
  const router = useRouter()
  const { signOut } = useSeller()
  const [open, setOpen] = React.useState(false)
  const [regionOpen, setRegionOpen] = React.useState(false)
  if (!me || !merchant) return null
  const many = me.merchants.length > 1
  const items: MenuItem[] = [
    ...(many ? [{ id: "switch", label: t("merchant.switch"), icon: Store, onSelect: () => setOpen(true) }] : []),
    { id: "region", label: t("settings.preferences"), icon: Globe, onSelect: () => setRegionOpen(true) },
    { id: "terms", label: t("legal.terms"), icon: FileText, divider: true, onSelect: () => { window.open(LEGAL_URLS.terms, "_blank", "noopener") } },
    { id: "privacy", label: t("legal.privacy"), icon: FileText, onSelect: () => { window.open(LEGAL_URLS.privacy, "_blank", "noopener") } },
    { id: "out", label: t("action.signOut"), icon: LogOut, divider: true, onSelect: () => void signOut() },
  ]
  const body = compact ? (
    <>
      <span className="min-w-0 break-words text-[17px] font-[650] leading-6">{merchant.display_name}</span>
      <ChevronsUpDown className="size-4 shrink-0 text-ink-2" aria-hidden />
    </>
  ) : (
    <>
      <Tile m={merchant} />
      <span className={cn("min-w-0 flex-1 text-left", rail && "hidden lg:block")}>
        <span className="block min-w-0 break-words text-base font-semibold leading-[22px]">{merchant.display_name}</span>
        <span className="block min-w-0 break-words text-[13px] font-medium text-ink-2">{`${t(`type.${merchant.type}`)} · ${t(`role.${merchant.role}`)}`}</span>
      </span>
      <ChevronsUpDown className={cn("size-4 shrink-0 text-muted", rail && "hidden lg:block")} aria-hidden />
    </>
  )
  return (
    <>
      {/* The business block is the account menu: switch business, region and language, the legal pages, sign out. */}
      <Menu
        label={t("shell.account")}
        align="left"
        items={items}
        className={cn("flex items-center gap-3 rounded-xl outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", compact ? "min-w-0 gap-1.5" : "w-full p-2 hover:bg-neutral-surface", rail && "justify-center lg:justify-start")}
        trigger={body}
      />
      <RegionLanguageSheet open={regionOpen} onOpenChange={setRegionOpen} />
      <Sheet open={open} onOpenChange={setOpen} title={t("merchant.switch")}>
        <ul className="-mx-2 space-y-1">
          {me.merchants.map((m) => {
            const current = m.id === merchant.id
            return (
              <li key={m.id}>
                <button type="button" aria-current={current ? "true" : undefined} onClick={() => { if (!current) { setMerchantId(m.id); router.push("/") } setOpen(false) }} className="flex min-h-14 w-full items-center gap-3 rounded-xl px-2 text-left outline-none hover:bg-neutral-surface focus-visible:ring-[3px] focus-visible:ring-ring/50">
                  <Tile m={m} size="size-10" />
                  <span className="min-w-0 flex-1">
                    <span className="block min-w-0 break-words text-[15px] font-semibold">{m.display_name}</span>
                    <span className="block min-w-0 break-words text-sm text-muted">{t(`type.${m.type}`)} · {t(`role.${m.role}`)}</span>
                  </span>
                  {current ? <Check className="size-5 text-primary-text" aria-label={t("merchant.current")} /> : null}
                </button>
              </li>
            )
          })}
          <li>
            <Link href="/onboarding" onClick={() => setOpen(false)} className="flex min-h-14 items-center gap-3 rounded-xl px-2 font-semibold text-primary-text outline-none hover:bg-neutral-surface focus-visible:ring-[3px] focus-visible:ring-ring/50">
              <span className="flex size-10 items-center justify-center rounded-lg border border-dashed border-input-edge"><Plus className="size-5" aria-hidden /></span>
              {t("merchant.add")}
            </Link>
          </li>
        </ul>
      </Sheet>
    </>
  )
}
