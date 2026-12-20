import RoleForm from "@/components/admin/RoleForm";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Users() {
  const me = await requireRole("admin");
  const { data, error } = await (await createClient()).from("profiles").select("id, username, role, created_at").order("created_at", { ascending: false }).limit(200);
  if (error) throw new Error(`users failed: ${error.message}`);
  return (
    <>
      <h1 className="mb-4 text-3xl font-extrabold">Users and roles</h1>
      <p className="mb-4 text-sm text-vault-muted">You can't change your own role. Role changes are enforced by the database.</p>
      <ul className="grid gap-2">
        {(data ?? []).map((u: any) => (
          <li key={u.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-vault-line bg-vault-card p-3">
            <span><span className="font-semibold">{u.username}</span> <span className="text-sm text-vault-muted">joined {new Date(u.created_at).toLocaleDateString("en-GB")}</span></span>
            <RoleForm userId={u.id} role={u.role} disabled={u.id === me.id} />
          </li>
        ))}
      </ul>
    </>
  );
}
