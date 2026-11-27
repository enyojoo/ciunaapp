import { pingHeartbeat } from "@/lib/heartbeat"
import { NextResponse, type NextRequest } from "next/server"
import { timingSafeEqual } from "node:crypto"
import { expireStaleTransfers, sendBookingReminders, sendDeliveryNudges, sendOrderNotifications, sendPickupReminders, sendSlotAlerts, sendTransferNotifications } from "@/lib/push-events"

export const maxDuration = 60

async function handle(request: NextRequest) {
  const secret = process.env.CRON_SECRET || ""
  const expected = Buffer.from(`Bearer ${secret}`)
  const actual = Buffer.from(request.headers.get("authorization") || "")
  if (!secret || actual.length !== expected.length || !timingSafeEqual(actual, expected)) return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  try {
    // Expire first so a transfer that just timed out is cancelled before anything else looks at it.
    const expired = await expireStaleTransfers()
    // allSettled: one failing job must not hide the others' results or stop the heartbeat (the cron itself ran).
    const names = ["orders", "transfers", "reminders", "slots", "pickups", "nudges"] as const
    const settled = await Promise.allSettled([sendOrderNotifications(), sendTransferNotifications(), sendBookingReminders(), sendSlotAlerts(), sendPickupReminders(), sendDeliveryNudges()])
    const failed: string[] = []
    const results: Record<string, unknown> = { expired }
    settled.forEach((r, i) => {
      if (r.status === "fulfilled") results[names[i]] = r.value
      else {
        failed.push(names[i])
        console.error(`order-notifications ${names[i]} failed`, r.reason instanceof Error ? r.reason.message : r.reason)
      }
    })
    await pingHeartbeat("order-notifications")
    return NextResponse.json({ ...results, ...(failed.length ? { failed } : {}) }, { status: failed.length ? 503 : 200 })
  } catch (e) {
    console.error("order-notifications cron failed", e instanceof Error ? e.message : e)
    return NextResponse.json({ error: "Job failed; it is safe to retry." }, { status: 503 })
  }
}
export const GET = handle
export const POST = handle
