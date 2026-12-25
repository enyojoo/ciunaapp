/**
 * Office roles. `super_admin` can do everything. `admin` can do everything except manage the Office team and the
 * second-approval setting. The others are scoped to their job: ops, finance, compliance, support.
 */
export type AdminRole = "admin" | "ops" | "support" | "finance" | "compliance" | "super_admin"

export type AdminPermission =
  | "merchants.read"
  | "merchants.review"
  | "merchants.manage"
  | "listings.review"
  | "orders.manage"
  | "finance.manage"
  | "fees.manage"
  | "kyb.manage"
  | "roles.manage"
  | "audit.read"
  | "support.read"
  | "support.manage"
  | "users.read"
  | "users.manage"
  | "compliance.manage"
  | "rates.manage"
  | "settings.manage"
  | "transactions.manage"
  | "catalog.manage"
  | "experts.manage"
  | "notifications.broadcast"

const ALL: AdminPermission[] = [
  "merchants.read", "merchants.review", "merchants.manage", "listings.review", "orders.manage", "finance.manage",
  "fees.manage", "kyb.manage", "roles.manage", "audit.read", "support.read", "support.manage",
  "users.read", "users.manage", "compliance.manage", "rates.manage", "settings.manage", "transactions.manage", "catalog.manage", "experts.manage", "notifications.broadcast",
]

export const ADMIN_ROLE_PERMISSIONS: Record<AdminRole, ReadonlySet<AdminPermission>> = {
  super_admin: new Set(ALL),
  admin: new Set(ALL.filter((p) => p !== "roles.manage")),
  ops: new Set<AdminPermission>(["merchants.read", "merchants.review", "merchants.manage", "listings.review", "orders.manage", "audit.read", "support.read", "support.manage", "users.read", "users.manage", "transactions.manage", "catalog.manage", "experts.manage", "notifications.broadcast"]),
  support: new Set<AdminPermission>(["merchants.read", "orders.manage", "support.read", "support.manage", "users.read"]),
  finance: new Set<AdminPermission>(["merchants.read", "finance.manage", "orders.manage", "audit.read", "support.read", "users.read", "rates.manage", "transactions.manage"]),
  compliance: new Set<AdminPermission>(["merchants.read", "merchants.review", "kyb.manage", "audit.read", "support.read", "users.read", "users.manage", "compliance.manage"]),
}

/** Roles Office can hand out. */
export const ADMIN_ASSIGNABLE_ROLES: readonly AdminRole[] = ["support", "ops", "finance", "compliance", "admin", "super_admin"]

export function isAssignableAdminRole(role: string): role is AdminRole {
  return (ADMIN_ASSIGNABLE_ROLES as readonly string[]).includes(role)
}

export function normalizeAdminRole(role: string | null | undefined): AdminRole {
  if (role === "super_admin" || role === "admin" || role === "ops" || role === "support" || role === "finance" || role === "compliance") return role
  return "ops"
}

export function adminCan(role: string | null | undefined, permission: AdminPermission): boolean {
  return ADMIN_ROLE_PERMISSIONS[normalizeAdminRole(role)].has(permission)
}

/** Read-only requests need no write permission; any admin role may read these legacy resources except settings and payouts. */
const SAFE = new Set(["GET", "HEAD", "OPTIONS"])

/**
 * Permission required by a legacy `/api/admin/*` route (those that predate `adminRoute`). `null` means no extra check here
 * (the route enforces its own, e.g. `adminRoute`). Keep in step with `docs/build-plan/office.md`.
 */
export function legacyAdminPermission(pathname: string, method: string): AdminPermission | null {
  const read = SAFE.has(method.toUpperCase())
  const p = pathname.replace(/\/+$/, "")
  const rules: [RegExp, AdminPermission | null, AdminPermission | null][] = [
    // [path, permission for writes, permission for reads (null = any admin role)]
    [/^\/api\/admin\/(exchange-rates|currencies)(\/|$)/, "rates.manage", null],
    [/^\/api\/admin\/referral-payouts(\/|$)/, "finance.manage", "finance.manage"],
    [/^\/api\/admin\/settings(\/|$)/, "settings.manage", null],
    [/^\/api\/admin\/transactions(\/|$)/, "transactions.manage", null],
    [/^\/api\/admin\/(users|auth-users)(\/|$)/, "users.manage", "users.read"],
    [/^\/api\/admin\/assistant(\/|$)/, "orders.manage", "support.read"],
    [/^\/api\/admin\/expert(\/|$)/, "experts.manage", null],
    [/^\/api\/admin\/hub(\/|$)/, "catalog.manage", null],
    [/^\/api\/referrals\/process-completion$/, "finance.manage", "finance.manage"],
    [/^\/api\/send-email-notification$/, "orders.manage", "orders.manage"],
  ]
  for (const [re, write, readPerm] of rules) if (re.test(p)) return read ? readPerm : write
  return null
}

/** `admin` keeps full access to the legacy routes, as it always had. */
export function adminCanLegacy(role: string | null | undefined, permission: AdminPermission): boolean {
  if (role === "admin") return true
  return adminCan(role, permission)
}
