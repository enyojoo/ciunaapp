import { NextResponse } from "next/server"
import { getCachedPublicPlatformFlags, type PublicPlatformFlags } from "@/lib/platform-settings-server"

export class MaintenanceError extends Error {
  readonly status = 503
  readonly code = "MAINTENANCE"
  constructor() {
    super("MAINTENANCE")
    this.name = "MaintenanceError"
  }
}

/** Blocks new money movement while Office maintenance mode is on. Reads and webhooks are not checked here. */
export async function assertMoneyMovementsOpen(
  read: () => Promise<Pick<PublicPlatformFlags, "maintenanceMode">> = getCachedPublicPlatformFlags,
) {
  const flags = await read()
  if (flags.maintenanceMode) throw new MaintenanceError()
}

export function maintenanceResponse() {
  return NextResponse.json(
    { error: "MAINTENANCE", errorCode: "MAINTENANCE" },
    { status: 503, headers: { "Retry-After": "120" } },
  )
}
