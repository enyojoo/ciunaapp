import { withProductMainCategoryFallback } from "@/lib/product-main-category"
import { isMissingSchemaError, type DbError } from "@/lib/safe-select"
import { MerchantError } from "./errors"

/**
 * Inserts or updates a seller product on a database that may not have the newest columns. Empty options are dropped
 * before product-options.sql has run; real options are refused rather than lost.
 */
export async function writeProduct<R extends { error: DbError }>(row: Record<string, unknown>, run: (row: Record<string, unknown>) => PromiseLike<R>): Promise<R> {
  const first = await withProductMainCategoryFallback(row, run)
  if (!("options" in row) || !isMissingSchemaError(first.error)) return first
  if ((row.options as unknown[]).length) throw new MerchantError("FEATURE_NOT_ENABLED", 503)
  const { options: _dropped, ...rest } = row
  return withProductMainCategoryFallback(rest, run)
}
