import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { t } from "@/lib/i18n"

/** Loading shape of the Compliance page: header, filter row, one table card. No outer padding (the layout supplies it). */
export function OfficeComplianceSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label={t("Loading compliance")}>
      <div className="space-y-2">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-4 w-80 max-w-full" />
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <Skeleton className="h-10 min-w-64 flex-1" />
        <Skeleton className="h-10 w-48" />
      </div>
      <Card className="gap-0 py-0">
        {[1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="flex items-center gap-4 border-b px-4 py-4 last:border-b-0">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-4 w-40" />
            <Skeleton className="ml-auto h-6 w-20 rounded-full" />
          </div>
        ))}
      </Card>
    </div>
  )
}
