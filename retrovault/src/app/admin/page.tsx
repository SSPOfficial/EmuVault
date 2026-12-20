import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const supabase = await createClient();
  const user = await getCurrentUser();
  const count = async (status?: string) => {
    let q = supabase.from("games").select("id", { count: "exact", head: true });
    if (status) q = q.eq("status", status);
    return (await q).count ?? 0;
  };
  const [published, draft, logs] = await Promise.all([
    count("published"), count("draft"),
    supabase.from("import_logs").select("id, provider, action, detail, created_at").order("created_at", { ascending: false }).limit(10),
  ]);
  return (
    <>
      <h1 className="text-3xl font-extrabold">Moderator dashboard</h1>
      <p className="mt-1 text-vault-muted">Signed in as {user?.username} ({user?.role}).</p>
      <ul className="my-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        <li className="rounded-lg border border-vault-line bg-vault-card p-4"><span className="text-2xl font-bold">{published}</span><span className="block text-sm text-vault-muted">Published games</span></li>
        <li className="rounded-lg border border-vault-line bg-vault-card p-4"><span className="text-2xl font-bold">{draft}</span><span className="block text-sm text-vault-muted">Drafts</span></li>
        <li className="rounded-lg border border-vault-line bg-vault-card p-4"><Link href="/admin/games/new" className="font-semibold underline">Add a game</Link></li>
      </ul>
      <h2 className="mb-2 text-xl font-bold">Recent activity</h2>
      {(logs.data ?? []).length === 0 ? <p className="text-vault-muted">No activity yet.</p> : (
        <ul className="grid gap-2 text-sm">
          {(logs.data ?? []).map((l: any) => (
            <li key={l.id} className="rounded border border-vault-line p-2">{new Date(l.created_at).toLocaleString("en-GB")} · {l.provider} · {l.action} · {l.detail?.title ?? ""}</li>
          ))}
        </ul>
      )}
      <p className="mt-6 text-sm text-vault-muted">Provider imports (ScreenScraper, EmuMovies) are not configured yet: manual entry is the active workflow.</p>
    </>
  );
}
