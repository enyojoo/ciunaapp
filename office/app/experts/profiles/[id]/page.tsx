"use client"

import { useParams, useRouter } from "next/navigation"
import { OfficeDashboardLayout } from "@/components/layout/office-dashboard-layout"
import { ExpertProfileRecord } from "@/components/experts/expert-profile-record"

export default function OfficeExpertProfileDetailPage() {
  const params = useParams()
  const router = useRouter()
  const id = String(params?.id || "")
  if (!id) return null
  return (
    <OfficeDashboardLayout>
      <ExpertProfileRecord key={id} id={id} variant="page" onDeleted={() => router.push("/experts/profiles")} />
    </OfficeDashboardLayout>
  )
}
