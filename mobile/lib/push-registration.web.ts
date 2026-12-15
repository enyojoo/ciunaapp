export { joinUrlFromNotification, routeForNotification, sendChatReply } from "./notification-routing"

/** Web has no device push token. Importing expo-notifications here only prints warnings. */
export async function registerForPush(): Promise<void> {}

export async function unregisterPush(): Promise<void> {}

export async function registerNotificationActions(): Promise<void> {}

export async function registerBookingActions(): Promise<void> {}
