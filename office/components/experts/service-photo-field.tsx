"use client"

import { useState } from "react"
import { BriefcaseBusiness } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { uploadHubServicePhoto } from "@/lib/upload-hub-assets"
import { cn } from "@/lib/utils"
import { t } from "@/lib/i18n"

/** A service's photo in a table row, or a quiet plate when it has none. */
export function ServicePhoto({ src, className }: { src: string | null | undefined; className?: string }) {
  return src
    ? <img src={src} alt="" className={cn("size-10 shrink-0 rounded-lg object-cover", className)} />
    : <span className={cn("flex size-10 shrink-0 items-center justify-center rounded-lg bg-neutral-surface text-neutral-text", className)} aria-hidden><BriefcaseBusiness className="size-4" /></span>
}

/** Upload, replace or remove the photo customers see on a service. */
export function ServicePhotoField({ id, value, onChange }: { id: string; value: string | null; onChange: (url: string | null) => void }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{t("Photo")}</Label>
      {value ? (
        <div className="flex items-center gap-3">
          <img src={value} alt="" className="aspect-[4/3] w-32 rounded-lg border object-cover" />
          <Button type="button" variant="outline" size="sm" onClick={() => onChange(null)}>{t("Remove")}</Button>
        </div>
      ) : null}
      <Input
        id={id}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        disabled={busy}
        onChange={async (e) => {
          const input = e.target
          const file = input.files?.[0]
          if (!file) return
          setBusy(true)
          setError(null)
          try { onChange(await uploadHubServicePhoto(file)) } catch (err) { setError(err instanceof Error ? err.message : t("Image upload failed")) } finally { setBusy(false); input.value = "" }
        }}
      />
      {busy ? <p className="text-sm text-muted-foreground" role="status">{t("Uploading...")}</p> : null}
      {error ? <p className="text-sm text-destructive-text" role="alert">{error}</p> : null}
    </div>
  )
}
