"use client";

import { useActionState } from "react";
import { setUserRole, type AdminState } from "@/lib/admin/actions";

export default function RoleForm({ userId, role, disabled }: { userId: string; role: string; disabled?: boolean }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(setUserRole, {});
  return (
    <form action={action} className="flex items-center gap-2">
      <input type="hidden" name="userId" value={userId} />
      <select name="role" defaultValue={role} disabled={disabled} aria-label="Role" className="rounded border border-vault-line bg-vault-card px-2 py-1 text-sm">
        <option value="user">user</option><option value="moderator">moderator</option><option value="admin">admin</option>
      </select>
      <button disabled={disabled || pending} className="rounded border border-vault-line px-3 py-1 text-sm disabled:opacity-50">Save</button>
      <span role="status" className="text-sm">{state.error ? <span className="text-red-300">{state.error}</span> : state.message}</span>
    </form>
  );
}
