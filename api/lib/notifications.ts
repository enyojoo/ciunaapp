import { createServerClient } from "@/lib/supabase"

const db = () => createServerClient()

/** Keeps a copy of a push in the customer's feed. Best effort: it never throws, and does nothing until notifications-feed.sql has run. */
export async function recordNotification(userId: string, title: string, body: string, data: Record<string, unknown> | undefined): Promise<void> {
  try {
    await db().from("notifications").insert({ user_id: userId, title: title.slice(0, 120), body: body.slice(0, 400), data: data ?? {} })
  } catch {
    /* the push itself must not fail because of the feed */
  }
}

export type NotificationRow = { id: number; title: string; body: string; data: Record<string, unknown>; created_at: string; read_at: string | null }

/** The latest 60 notifications and how many are unread. An absent table reads as an empty feed. */
export async function listNotifications(userId: string): Promise<{ notifications: NotificationRow[]; unread: number }> {
  const { data, error } = await db().from("notifications").select("id,title,body,data,created_at,read_at").eq("user_id", userId).order("created_at", { ascending: false }).limit(60)
  if (error) return { notifications: [], unread: 0 }
  const rows = (data || []) as NotificationRow[]
  return { notifications: rows, unread: rows.filter((r) => !r.read_at).length }
}

export async function markNotificationsRead(userId: string): Promise<void> {
  await db().from("notifications").update({ read_at: new Date().toISOString() }).eq("user_id", userId).is("read_at", null)
}
