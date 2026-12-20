export type Role = "user" | "moderator" | "admin";

const RANK: Record<Role, number> = { user: 1, moderator: 2, admin: 3 };

/** Visitors (role = null) never satisfy a role requirement. */
export function hasRole(actual: Role | null | undefined, required: Role): boolean {
  if (!actual) return false;
  return RANK[actual] >= RANK[required];
}
