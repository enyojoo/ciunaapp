import { Briefcase } from "lucide-react"
import { serviceLineArt } from "@ciuna/shared/design"

/** What the app shows for a service line: the uploaded image, else the icon drawn for it, on the line's own tint. */
export function ServiceLineIcon({ slug, iconUrl, size = 56 }: { slug: string; iconUrl?: string | null; size?: number }) {
  const art = serviceLineArt(slug)
  const glyph = Math.round(size * 0.54)
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center bg-primary-tint text-primary-text"
      style={{ width: size, height: size, borderRadius: size * 0.32, ...(art ? { background: art.bg, color: art.fg } : {}) }}
      data-testid="service-line-icon"
      data-icon={iconUrl ? "image" : art?.icon ?? "none"}
    >
      {iconUrl ? (
        <img src={iconUrl} alt="" className="object-contain" style={{ width: size * 0.72, height: size * 0.72 }} />
      ) : art ? (
        <svg width={glyph} height={glyph} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={art.path} /></svg>
      ) : (
        <Briefcase style={{ width: glyph, height: glyph }} strokeWidth={1.6} aria-hidden />
      )}
    </span>
  )
}

/** The Home tile as customers see it. */
export function ServiceTilePreview({ slug, iconUrl, title, description, soon }: { slug: string; iconUrl?: string | null; title: string; description?: string; soon?: string }) {
  return (
    <div className={`relative flex min-h-[148px] w-44 flex-col gap-0.5 rounded-[20px] p-4 ${soon ? "border border-dashed border-input" : "border bg-card shadow-sm"}`} data-testid="service-tile-preview">
      <span className="mb-2.5"><ServiceLineIcon slug={slug} iconUrl={iconUrl} /></span>
      <p className="min-w-0 break-words text-[17px] font-semibold leading-snug">{title}</p>
      {description ? <p className="break-words text-[13px] leading-[18px] text-muted-foreground">{description}</p> : null}
      {soon ? <span className="absolute right-3 top-3 rounded-full bg-muted px-2 py-0.5 text-[11px] font-bold text-muted-foreground">{soon}</span> : null}
    </div>
  )
}
