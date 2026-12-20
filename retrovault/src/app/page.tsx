import { createClient } from "@/lib/supabase/server";
import { HOME_COLLECTIONS } from "@/lib/collections";
import { featuredGames, listGames } from "@/lib/data/games";
import FeaturedBanner from "@/components/FeaturedBanner";
import GameRow from "@/components/GameRow";

export const dynamic = "force-dynamic"; // rankings must reflect current recommendations

export default async function Home() {
  const supabase = await createClient();
  const now = new Date();
  const [featured, rows] = await Promise.all([
    featuredGames(supabase),
    Promise.all(HOME_COLLECTIONS.map(async (c) => ({ spec: c, games: await listGames(supabase, c.params(now)) }))),
  ]);
  const visible = rows.filter((r) => r.games.length > 0);

  return (
    <>
      <FeaturedBanner items={featured} />
      {visible.length === 0 && featured.length === 0 ? (
        <section className="py-16">
          <h1 className="text-4xl font-extrabold">Discover retro games worth playing</h1>
          <p className="mt-3 max-w-2xl text-vault-muted">
            The catalogue is empty. Games are added by moderators (Stage 5), and collections fill in as people recommend them.
          </p>
        </section>
      ) : (
        visible.map((r) => <GameRow key={r.spec.id} id={r.spec.id} title={r.spec.title} games={r.games} />)
      )}
    </>
  );
}
