"use client"
import * as React from "react"
import { useParams, useSearchParams } from "next/navigation"
import { BookingDetail } from "@/components/expert/booking-detail"
import { ExpertOnly } from "@/components/expert/shared"

export default function BookingDetailPage() {
  return <ExpertOnly><React.Suspense fallback={null}><Content /></React.Suspense></ExpertOnly>
}

function Content() {
  const { id } = useParams<{ id: string }>()
  return <BookingDetail key={id} id={id} decline={useSearchParams().get("decline") === "1"} />
}
