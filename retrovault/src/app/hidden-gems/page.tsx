import { createClient } from "@/lib/supabase/server";
import { HIDDEN_GEM_MAX } from "@/lib/collections";
import { listGames } from "@/lib/data/games";
import GameGrid from "@/components/GameGrid";

export const dynamic = "force-dynamic";
export const metadata = { title: "Hidden Gems | RetroVault" };

export default async function HiddenGems() {
  const games = await listGames(await createClient(), { p_sort: "most_recommended", p_min_recs: 1, p_max_recs: HIDDEN_GEM_MAX, p_limit: 60 });
  return (
    <>
      <h1 className="text-3xl font-extrabold">Hidden Gems</h1>
      <p className="mb-5 mt-1 text-vault-muted">Games with 1 to {HIDDEN_GEM_MAX} recommendations: loved by the few who found them.</p>
      <GameGrid games={games} empty="No hidden gems yet." />
    </>
  );
}
