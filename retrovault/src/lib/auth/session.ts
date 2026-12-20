import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { hasRole, type Role } from "./roles";

export type CurrentUser = { id: string; email: string | undefined; username: string; avatarUrl: string | null; role: Role };

/** Returns the signed-in user with profile, or null for visitors. Uses getUser() (verified), not getSession(). */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data: profile } = await supabase
    .from("profiles").select("username, avatar_url, role").eq("id", user.id).single();
  if (!profile) return null;
  return { id: user.id, email: user.email, username: profile.username, avatarUrl: profile.avatar_url, role: profile.role as Role };
}

/** Server-side gate. Database RLS is the second, independent layer. */
export async function requireRole(required: Role): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!hasRole(user.role, required)) redirect("/?error=forbidden");
  return user;
}
