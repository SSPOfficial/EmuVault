import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { hasRole } from "@/lib/auth/roles";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("moderator"); // server-side gate; the database enforces roles again
  return (
    <>
      <nav aria-label="Admin" className="mb-6 flex flex-wrap gap-4 border-b border-vault-line pb-3 text-sm">
        <Link href="/admin" className="font-semibold">Dashboard</Link>
        <Link href="/admin/games">Games</Link>
        <Link href="/admin/games/new">Add game</Link>
        {hasRole(user.role, "admin") && (<><Link href="/admin/users">Users and roles</Link><Link href="/admin/platforms">Consoles</Link></>)}
      </nav>
      {children}
    </>
  );
}
