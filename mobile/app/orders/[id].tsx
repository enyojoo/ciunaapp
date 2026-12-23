import { useLocalSearchParams } from "expo-router"
import { OrderDetail } from "@/components/order-detail"

export default function OrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  return <OrderDetail key={id} id={id} />
}
