"use client"

import { useParams } from "next/navigation"
import { MerchantRecord } from "@/components/merchants/merchant-record"

export default function MerchantDetailPage() {
  const { id } = useParams<{ id: string }>()
  return (
    <>
      <MerchantRecord id={id} variant="page" />
    </>
  )
}
