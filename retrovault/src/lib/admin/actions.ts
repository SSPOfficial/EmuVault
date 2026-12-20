"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";
import { hasRole, type Role } from "@/lib/auth/roles";
import { gameInputSchema, platformSchema, roleChangeSchema } from "./schema";

export type Duplicate = { game_id: number; slug: string; title: string; status: string; release_year: number | null; platforms: string[]; reason: string };
export type AdminState = { error?: string; message?: string; duplicates?: Duplicate[] };

/** Server-side role check for every action. The database re-checks the caller's role as well. */
async function guard(role: Role) {
  const user = await getCurrentUser();
  return user && hasRole(user.role, role) ? user : null;
}

function friendly(message: string): string {
  if (message.includes("forbidden")) return "You don't have permission to do that.";
  if (message.includes("release_required")) return "Add at least one console version before publishing.";
  if (message.includes("unknown_platform")) return "One of the selected consoles doesn't exist.";
  if (message.includes("unknown_genre")) return "One of the selected genres doesn't exist.";
  if (message.includes("cannot_change_own_role")) return "You can't change your own role.";
  if (message.includes("duplicate key") || message.includes("23505")) return "That would duplicate an existing entry (same provider ID or console/region).";
  return "Something went wrong. Nothing was saved.";
}

export async function checkDuplicates(title: string, provider?: string, providerId?: string, excludeId?: number): Promise<Duplicate[]> {
  if (!(await guard("moderator")) || title.trim().length < 2) return [];
  const supabase = await createClient();
  const { data } = await supabase.rpc("find_duplicate_games", {
    p_title: title.trim(), p_provider: provider || null, p_provider_id: providerId || null, p_exclude_id: excludeId ?? null,
  });
  return (data ?? []) as Duplicate[];
}

export async function saveGame(_prev: AdminState, formData: FormData): Promise<AdminState> {
  if (!(await guard("moderator"))) return { error: "You don't have permission to do that." };

  let raw: unknown;
  try { raw = JSON.parse(String(formData.get("payload") ?? "")); } catch { return { error: "Invalid form data." }; }
  const parsed = gameInputSchema.safeParse(raw);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: `${i.path.join(".") || "Form"}: ${i.message}` };
  }
  const idRaw = formData.get("game_id");
  const gameId = idRaw ? Number(idRaw) : null;
  if (gameId !== null && (!Number.isInteger(gameId) || gameId <= 0)) return { error: "Invalid game." };

  if (gameId === null && formData.get("confirm_duplicate") !== "on") {
    const dupes = await checkDuplicates(parsed.data.title, parsed.data.metadata_provider, parsed.data.metadata_provider_id);
    if (dupes.length > 0) return { error: "Possible duplicates found. Add a version to an existing game instead, or confirm this is a different game.", duplicates: dupes };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("save_game", { p_payload: parsed.data, p_game_id: gameId });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/", "layout");
  redirect(`/admin/games/${data}/edit?saved=1`);
}

export async function setUserRole(_prev: AdminState, formData: FormData): Promise<AdminState> {
  if (!(await guard("admin"))) return { error: "Only administrators can change roles." };
  const parsed = roleChangeSchema.safeParse({ userId: formData.get("userId"), role: formData.get("role") });
  if (!parsed.success) return { error: "Invalid request." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_user_role", { p_user: parsed.data.userId, p_role: parsed.data.role });
  if (error) return { error: friendly(error.message) };
  revalidatePath("/admin/users");
  return { message: "Role updated." };
}

export async function addPlatform(_prev: AdminState, formData: FormData): Promise<AdminState> {
  if (!(await guard("admin"))) return { error: "Only administrators can add consoles." };
  const parsed = platformSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const supabase = await createClient();
  const { error } = await supabase.from("platforms").insert(parsed.data); // RLS: admins only
  if (error) return { error: error.code === "23505" ? "A console with that name or slug already exists." : "Could not add the console." };
  revalidatePath("/", "layout");
  return { message: `${parsed.data.name} added.` };
}
