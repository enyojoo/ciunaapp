import { useEffect, useState } from "react"
import { useRouter } from "expo-router"
import { useTranslation } from "react-i18next"
import { SupportStatusBadge, type SupportStatus } from "@/components/support-status"
import { ListGroup, ListRow } from "@/components/ui"
import { authJson } from "@/lib/social-api"
import { useFocusRevalidate } from "@/lib/use-focus-revalidate"

type Request = { id: string; subject: string; status: SupportStatus; order_id: string | null; last_message_preview: string | null }

/** The support requests opened about this order, so the conversation stays on the order. Renders nothing when there are none. */
export function OrderRequests({ orderId }: { orderId: string }) {
  const { t } = useTranslation("app")
  const router = useRouter()
  const [rows, setRows] = useState<Request[]>([])
  const [reload, setReload] = useState(0)
  useFocusRevalidate(() => setReload((n) => n + 1))

  useEffect(() => {
    let on = true
    authJson<{ requests?: Request[] }>("/api/support/requests")
      .then((r) => on && setRows((r.requests || []).filter((x) => x.order_id === orderId)))
      .catch(() => undefined)
    return () => {
      on = false
    }
  }, [orderId, reload])

  if (!rows.length) return null
  return (
    <ListGroup title={t("support.req.onOrder", { defaultValue: "Your requests about this order" })}>
      {rows.map((r) => (
        <ListRow
          key={r.id}
          title={r.subject}
          subtitle={r.last_message_preview || undefined}
          trailing={<SupportStatusBadge status={r.status} />}
          onPress={() => router.push(`/support/${r.id}` as never)}
          wrap
        />
      ))}
    </ListGroup>
  )
}
