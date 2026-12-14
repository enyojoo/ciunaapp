"use client"
import * as React from "react"
import Link from "next/link"
import { useRouter, useSearchParams } from "next/navigation"
import { ChevronRight, MessageSquare, Star, PageHeader, Tabs, cn } from "@ciuna/ui-web"
import { useSeller } from "@/lib/session"
import { useT } from "@/lib/i18n"
import { Group } from "@/components/money/ui"
import { SettingsEmbed } from "@/components/settings/section-header"
import { ProfileSection } from "@/components/settings/profile"
import { VerificationSection } from "@/components/settings/verification"
import { FulfilmentSection } from "@/components/settings/fulfilment"
import { AvailabilitySection } from "@/components/settings/availability"
import { PayoutMethodsSection } from "@/components/settings/payout-methods"
import { TeamSection } from "@/components/settings/team"
import { NotificationsSection } from "@/components/settings/notifications"
import { SecuritySection } from "@/components/settings/security"
import { SupportSection } from "@/components/settings/support"
import { LegalSection } from "@/components/settings/legal"
import { PreferencesSection } from "@/components/settings/preferences"

interface SectionDef { id: string; label: string; permission?: string; only?: "store" | "expert"; Comp: React.ComponentType }
interface TabDef { id: string; label: string; sections: SectionDef[] }

export default function SettingsPage() {
  return <React.Suspense fallback={null}><SettingsContent /></React.Suspense>
}

function SettingsContent() {
  const { t } = useT()
  const { merchant, can, me } = useSeller()
  const router = useRouter()
  const params = useSearchParams()
  if (!merchant) return null

  const defs: TabDef[] = [
    {
      id: "business", label: t("more.group.business"), sections: [
        { id: "profile", label: t(merchant.type === "store" ? "more.storeProfile" : "more.expertProfile"), permission: "profile", Comp: ProfileSection },
        { id: "verification", label: t("more.verification"), permission: "documents", Comp: VerificationSection },
        { id: "fulfilment", label: t("more.fulfillment"), permission: "catalog", only: "store", Comp: FulfilmentSection },
        { id: "availability", label: t("nav.availability"), permission: "availability", only: "expert", Comp: AvailabilitySection },
      ],
    },
    { id: "payouts", label: t("more.payoutMethods"), sections: [{ id: "methods", label: t("more.payoutMethods"), permission: "payouts", Comp: PayoutMethodsSection }] },
    { id: "team", label: t("more.team"), sections: [{ id: "team", label: t("more.team"), permission: "team", Comp: TeamSection }] },
    { id: "notifications", label: t("more.alerts"), sections: [{ id: "alerts", label: t("more.alerts"), Comp: NotificationsSection }] },
    {
      id: "account", label: t("more.group.account"), sections: [
        { id: "security", label: t("more.security"), Comp: SecuritySection },
        { id: "preferences", label: t("settings.preferences"), Comp: PreferencesSection },
        { id: "support", label: t("more.support"), Comp: SupportSection },
        { id: "legal", label: t("more.legal"), Comp: LegalSection },
      ],
    },
  ]
  const tabs = defs
    .map((tab) => ({ ...tab, sections: tab.sections.filter((s) => (!s.permission || can(s.permission)) && (!s.only || s.only === merchant.type)) }))
    .filter((tab) => tab.sections.length > 0)

  const tab = tabs.find((x) => x.id === params.get("tab")) ?? tabs[0]
  const section = tab.sections.find((s) => s.id === params.get("section")) ?? tab.sections[0]
  const go = (tabId: string, sectionId?: string) => router.replace(`/settings?tab=${tabId}${sectionId ? `&section=${sectionId}` : ""}`, { scroll: false })
  const quick = [
    can("messages") ? { href: "/messages", label: t("nav.messages"), icon: MessageSquare } : null,
    can("orders") ? { href: "/reviews", label: t("reviews.nav"), icon: Star } : null,
  ].filter(Boolean) as Array<{ href: string; label: string; icon: React.ElementType }>

  return (
    <div>
      <PageHeader title={t("nav.settings")} description={me?.user.email} />
      {/* Messages and Reviews are in the sidebar from 768px; on phones they stay one tap away here. */}
      {quick.length ? (
        <div className="mb-4 md:hidden">
          <Group>
            {quick.map((q) => (
              <Link key={q.href} href={q.href} className="relative flex min-h-14 items-center gap-3 px-4 py-2.5 outline-none hover:bg-plate-quiet [&+*]:before:absolute [&+*]:before:left-[68px] [&+*]:before:right-0 [&+*]:before:top-0 [&+*]:before:h-px [&+*]:before:bg-hairline">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-plate-quiet"><q.icon className="size-5" aria-hidden /></span>
                <span className="min-w-0 flex-1 text-base font-semibold leading-[22px]">{q.label}</span>
                <ChevronRight className="size-5 shrink-0 text-subtle" aria-hidden />
              </Link>
            ))}
          </Group>
        </div>
      ) : null}

      <Tabs value={tab.id} onChange={(v) => go(v)} items={tabs.map((x) => ({ value: x.id, label: x.label }))} className="mb-4" />

      {tab.sections.length > 1 ? (
        <div className="mb-5 flex gap-2 overflow-x-auto [scrollbar-width:none]" role="group" aria-label={tab.label}>
          {tab.sections.map((s) => (
            <button key={s.id} type="button" aria-pressed={s.id === section.id} onClick={() => go(tab.id, s.id)} className={cn("inline-flex min-h-9 shrink-0 items-center whitespace-nowrap rounded-full border px-3.5 text-sm font-semibold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50", s.id === section.id ? "border-ink bg-ink text-white" : "border-hairline bg-white text-ink hover:bg-plate-quiet")}>{s.label}</button>
          ))}
        </div>
      ) : null}

      <SettingsEmbed value>
        <section key={`${tab.id}:${section.id}`} aria-label={section.label}><section.Comp /></section>
      </SettingsEmbed>
    </div>
  )
}
