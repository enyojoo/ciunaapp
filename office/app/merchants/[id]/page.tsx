"use client"

import { useParams } from "next/navigation"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { MerchantRecord } from "@/components/merchants/merchant-record"

export default function MerchantDetailPage() {
  const { id } = useParams<{ id: string }>()
  return (
    <OfficeDashboardLayout>
      <MerchantRecord id={id} variant="page" />
    </OfficeDashboardLayout>
  )
}
