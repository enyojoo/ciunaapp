"use client"
import * as React from "react"
import Link from "next/link"
import { newDraftId } from "@/components/catalog/draft"
import { ArrowLeft } from "@ciuna/ui-web"
import { PageHeader } from "@ciuna/ui-web"
import { useT } from "@/lib/i18n"
import { ProductForm } from "@/components/catalog/product-form"

export default function NewProductPage() {
  const { t } = useT()
  // The draft id stays in the address, so a reload continues the same unfinished product.
  const [draftId, setDraftId] = React.useState<string | null>(null)
  React.useEffect(() => {
    const url = new URL(window.location.href)
    const id = url.searchParams.get("draft") ?? newDraftId()
    url.searchParams.set("draft", id)
    window.history.replaceState(null, "", url)
    setDraftId(id)
  }, [])
  return (
    <div className="mx-auto w-full max-w-5xl">
      <PageHeader
        back={<Link href="/catalog" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-muted hover:text-ink"><ArrowLeft className="size-4" />{t("catalog.back")}</Link>}
        title={t("catalog.new.title")}
      />
      {draftId ? <ProductForm product={null} draftId={draftId} /> : null}
    </div>
  )
}
