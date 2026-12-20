import Link from "next/link";
import { notFound } from "next/navigation";
import BrowsePanel from "@/components/BrowsePanel";
import GameRow from "@/components/GameRow";
import GameCard from "@/components/GameCard";
import { createClient } from "@/lib/supabase/server";
import { HIDDEN_GEM_MAX } from "@/lib/collections";
import { listGames } from "@/lib/data/games";
import type { SearchParams } from "@/lib/discover";

export const dynamic = "force-dynamic";

export default async function YearPage({ params, searchParams }: { params: Promise<{ year: string }>; searchParams: Promise<SearchParams> }) {
  const year = Number((await params).year);
  if (!Number.isInteger(year) || year < 1950 || year > 2100) notFound();
  const supabase = await createClient();

  const [favourite, gems, rel] = await Promise.all([
    listGames(supabase, { p_year: year, p_min_recs: 1, p_limit: 1 }),
    listGames(supabase, { p_year: year, p_min_recs: 1, p_max_recs: HIDDEN_GEM_MAX, p_limit: 20 }),
    supabase.from("game_releases").select("platforms(name, slug), games!inner(release_year)").eq("games.release_year", year),
  ]);
  const consoles = new Map<string, string>();
  for (const r of (rel.data ?? []) as unknown as { platforms: { name: string; slug: string } }[]) consoles.set(r.platforms.slug, r.platforms.name);

  return (
    <>
      <h1 className="text-3xl font-extrabold">Best of {year}</h1>
      {consoles.size > 0 && (
        <ul aria-label={`Consoles with ${year} games`} className="mb-6 mt-3 flex flex-wrap gap-2 text-sm">
          {[...consoles.entries()].map(([slug, name]) => (
            <li key={slug}><Link href={`/consoles/${slug}`} className="rounded-full border border-vault-line px-3 py-1 hover:bg-vault-card">{name}</Link></li>
          ))}
        </ul>
      )}
      {favourite[0] && (
        <section aria-labelledby="fav" className="mb-8">
          <h2 id="fav" className="mb-3 text-xl font-bold">Community favourite of {year}</h2>
          <div className="w-48"><GameCard game={favourite[0]} fluid /></div>
        </section>
      )}
      {gems.length > 0 && <GameRow id="gems" title={`Hidden gems of ${year}`} games={gems} />}
      <h2 className="mb-3 text-xl font-bold">Most recommended of {year}</h2>
      <BrowsePanel basePath={`/years/${year}`} searchParams={await searchParams} fixed={{ year }} />
    </>
  );
}
