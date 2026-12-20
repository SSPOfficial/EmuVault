import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { daysAgo } from "@/lib/collections";
import { listGames } from "@/lib/data/games";
import GameGrid from "@/components/GameGrid";

export const dynamic = "force-dynamic";
export const metadata = { title: "Trending | RetroVault" };

const PERIODS = { week: { days: 7, label: "This week" }, month: { days: 30, label: "This month" } } as const;

export default async function Trending({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const { period } = await searchParams;
  const key = period === "month" ? "month" : "week";
  const games = await listGames(await createClient(), {
    p_sort: "trending", p_since: daysAgo(new Date(), PERIODS[key].days), p_min_recs: 1, p_limit: 60,
  });
  return (
    <>
      <h1 className="text-3xl font-extrabold">Trending</h1>
      <p className="mt-1 text-vault-muted">Ranked by recommendations received in the selected period.</p>
      <nav aria-label="Time period" className="my-5 flex gap-2">
        {(Object.keys(PERIODS) as (keyof typeof PERIODS)[]).map((k) => (
          <Link key={k} href={`/trending?period=${k}`} aria-current={k === key ? "page" : undefined}
            className={`rounded-full border px-4 py-1 text-sm ${k === key ? "border-vault-accent bg-vault-accent text-black" : "border-vault-line"}`}>
            {PERIODS[k].label}
          </Link>
        ))}
      </nav>
      <GameGrid games={games} empty="Nothing is trending yet. Recommend a game to get things started." />
    </>
  );
}
