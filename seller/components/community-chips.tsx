"use client"
import { COMMUNITY_IDS, MAX_STORE_COMMUNITIES } from "@ciuna/shared"
import { Chip } from "@ciuna/ui-web"
import { FieldLabel } from "@/components/flow/parts"
import { useT } from "@/lib/i18n"

/** The communities a store serves, up to five. Used when the store is created and in its business profile. */
export function CommunityChips({ value, onChange, disabled }: { value: string[]; onChange: (next: string[]) => void; disabled?: boolean }) {
  const { t } = useT()
  return (
    <div>
      <FieldLabel>{t("profile.communities")}</FieldLabel>
      <div className="flex flex-wrap gap-2" role="group" aria-label={t("profile.communities")}>
        {COMMUNITY_IDS.map((id) => {
          const on = value.includes(id)
          const full = !on && value.length >= MAX_STORE_COMMUNITIES
          return (
            <span key={id} className={!disabled && !full ? undefined : "pointer-events-none opacity-50"}>
              <Chip selected={on} onClick={() => { if (!disabled && !full) onChange(on ? value.filter((c) => c !== id) : [...value, id]) }}>{t(`community.${id}`)}</Chip>
            </span>
          )
        })}
      </div>
      <p className="mt-2 text-[13px] font-medium leading-[18px] text-ink-2">{t("profile.communities.hint", { max: MAX_STORE_COMMUNITIES })} {t("profile.communities.count", { n: value.length, max: MAX_STORE_COMMUNITIES })}</p>
    </div>
  )
}
