import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminGames({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim().slice(0, 80);
  const supabase = await createClient();
  let query = supabase.from("games").select("id, slug, title, status, release_year, featured, date_added").order("date_added", { ascending: false }).limit(100);
  if (q) query = query.ilike("title", `%${q.replace(/[%_\\]/g, "\\$&")}%`);
  const { data, error } = await query;
  if (error) throw new Error(`games list failed: ${error.message}`);
  return (
    <>
      <h1 className="mb-4 text-3xl font-extrabold">Games</h1>
      <form className="mb-4 flex gap-2" role="search" aria-label="Find a game to edit">
        <input name="q" defaultValue={q} placeholder="Search titles" aria-label="Search titles" className="rounded-md border border-vault-line bg-vault-card px-3 py-1.5 text-sm" />
        <button className="rounded border border-vault-line px-3 py-1.5 text-sm">Search</button>
      </form>
      {(data ?? []).length === 0 ? <p className="text-vault-muted">No games yet. <Link className="underline" href="/admin/games/new">Add the first one</Link>.</p> : (
        <ul className="grid gap-2">
          {(data ?? []).map((g: any) => (
            <li key={g.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-vault-line bg-vault-card p-3">
              <span><span className="font-semibold">{g.title}</span> <span className="text-sm text-vault-muted">{g.release_year ?? "year unknown"} · {g.status}{g.featured ? " · featured" : ""}</span></span>
              <span className="flex gap-4 text-sm">
                {g.status === "published" && <Link className="underline" href={`/games/${g.slug}`}>View</Link>}
                <Link className="underline" href={`/admin/games/${g.id}/edit`}>Edit</Link>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
