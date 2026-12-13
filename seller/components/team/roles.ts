/** Roles an owner can give, each with the key of its plain-words permission line. */
export const ASSIGNABLE_ROLES = ["manager", "staff", "finance"] as const
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number]
export const rolePermKey = (role: string) => `team.perm.${role}`
