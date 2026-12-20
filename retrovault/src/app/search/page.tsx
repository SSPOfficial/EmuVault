import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PAGE_SIZE } from "@/lib/discover";
import GameGrid from "@/components/GameGrid";
import type { GameCardData } from "@/lib/data/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Search | RetroVault" };

export default async function Search({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.min(Math.max(Number.parseInt(sp.page ?? "1", 10) || 1, 1), 10_000);
  let rows: (GameCardData & { total_count: number })[] = [];
  if (q.length >= 2) {
    const { data, error } = await (await createClient()).rpc("search_games", { p_query: q, p_limit: PAGE_SIZE, p_offset: (page - 1) * PAGE_SIZE });
    if (error) throw new Error(`search failed: ${error.message}`);
    rows = (data ?? []) as typeof rows;
  }
  const total = Number(rows[0]?.total_count ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (p: number) => `/search?q=${encodeURIComponent(q)}${p > 1 ? `&page=${p}` : ""}`;
  return (
    <>
      <h1 className="mb-2 text-3xl font-extrabold">Search</h1>
      <form action="/search" role="search" className="mb-5 flex gap-2">
        <input name="q" defaultValue={q} aria-label="Search games" placeholder="Title, developer, publisher, genre or console" className="w-full max-w-xl rounded-md border border-vault-line bg-vault-card px-3 py-2" />
        <button className="rounded-md bg-vault-accent px-4 py-2 font-semibold text-black">Search</button>
      </form>
      {q.length < 2 ? <p className="text-vault-muted">Type at least 2 characters.</p> : (
        <>
          <p className="mb-3 text-sm text-vault-muted" aria-live="polite">{total} result{total === 1 ? "" : "s"} for "{q}"</p>
          <GameGrid games={rows} empty="No games matched. Try a shorter or different term." />
          {pages > 1 && (
            <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-4 text-sm">
              {page > 1 ? <Link href={href(page - 1)} className="rounded border border-vault-line px-3 py-1">Previous</Link> : <span className="px-3 py-1 text-vault-muted">Previous</span>}
              <span>Page {page} of {pages}</span>
              {page < pages ? <Link href={href(page + 1)} className="rounded border border-vault-line px-3 py-1">Next</Link> : <span className="px-3 py-1 text-vault-muted">Next</span>}
            </nav>
          )}
        </>
      )}
    </>
  );
}
