"use client"
import { useParams } from "next/navigation"
import { SellerNoAccess } from "@/components/no-access"
import { useSeller } from "@/lib/session"
import { OrderDetail } from "@/components/orders/order-detail"

export default function OrderDetailPage() {
  const { can } = useSeller()
  const params = useParams<{ id: string }>()
  if (!can("orders")) return <SellerNoAccess titleKey="orders.noAccess.title" bodyKey="orders.noAccess.body" />
  return <OrderDetail id={decodeURIComponent(String(params.id))} />
}
