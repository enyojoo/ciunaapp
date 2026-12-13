"use client"
import * as React from "react"
import Link from "next/link"
import { EmptyState, Lock, PageHeader, buttonVariants } from "@ciuna/ui-web"
import { useSeller } from "@/lib/session"
import { useT } from "@/lib/i18n"

/** No-access page (design SellerStates): page heading, lock empty state with localised copy, link back to Home. */
export function SellerNoAccess({ pageTitle, titleKey = "noAccess.title", bodyKey = "noAccess.body" }: { pageTitle?: string; titleKey?: string; bodyKey?: string }) {
  const { t } = useT()
  return (
    <>
      {pageTitle ? <PageHeader title={pageTitle} /> : null}
      {/* SellerStates: the empty-state pattern with a lock, who can open it, and one quiet way back. */}
      <div role="status"><EmptyState icon={<Lock aria-hidden />} title={t(titleKey)} description={t(bodyKey)} action={<Link href="/" className={buttonVariants({ variant: "secondary", size: "sm" })}>{t("noAccess.back")}</Link>} /></div>
    </>
  )
}

/** Renders the lock screen unless the signed-in member holds `permission`. Waits for the merchant to load. */
export function RequirePermission({ permission, titleKey, bodyKey, children }: { permission: string; titleKey?: string; bodyKey?: string; children: React.ReactNode }) {
  const { merchant, can } = useSeller()
  if (!merchant) return <>{children}</>
  if (!can(permission)) return <SellerNoAccess titleKey={titleKey} bodyKey={bodyKey} />
  return <>{children}</>
}
