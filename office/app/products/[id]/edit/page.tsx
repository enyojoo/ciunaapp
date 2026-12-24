"use client"
import { t } from "@/lib/i18n"
import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { PackageX } from "lucide-react"
import { officeFetch } from "@/lib/api-client"
import { OfficeHubProductsView } from "@/components/hub/office-hub-products-view"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { PageHeader } from "@/components/office/page-header"
import { EmptyState } from "@/components/office/empty-state"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"

export default function EditProduct() {
  const { id } = useParams<{ id: string }>(),
    [line, setLine] = useState<"food" | "mart" | null>(null),
    [error, setError] = useState(""),
    [attempt, setAttempt] = useState(0)
  useEffect(() => {
    setError("")
    void officeFetch(`/api/admin/hub/products/${id}`)
      .then(async (r) => {
        const d = await r.json()
        if (!r.ok) throw Error(d.error)
        const p = d.product
        const value = p.service_line_slug || String(p.category).toLowerCase()
        if (!["food", "mart"].includes(value))
          throw Error(t("Product needs a marketplace service line before editing."))
        setLine(value)
      })
      .catch((e) => setError(e.message || t("Could not load the product.")))
  }, [id, attempt])
  return line ? (
    <OfficeHubProductsView fixedLineSlug={line} initialEditId={id} />
  ) : (
    <OfficeDashboardLayout>
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader title={t("Edit product")} description={t("Opening the product to edit.")} />
        <Card className="py-0">
          {error ? (
            <div role="alert">
              <EmptyState
                icon={PackageX}
                title={t("Could not open this product")}
                hint={error}
                action={
                  <Button variant="outline" className="h-10" onClick={() => setAttempt((n) => n + 1)}>
                    {t("Retry")}
                  </Button>
                }
              />
            </div>
          ) : (
            <div role="status" aria-busy="true" aria-label={t("Loading product")} className="space-y-3 p-6">
              <Skeleton className="h-8 w-1/2" />
              <Skeleton className="h-10" />
              <Skeleton className="h-10" />
            </div>
          )}
        </Card>
      </div>
    </OfficeDashboardLayout>
  )
}
