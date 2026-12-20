import Link from "next/link";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import RecommendButton from "@/components/RecommendButton";

export const dynamic = "force-dynamic";
export const metadata = { title: "My Recommendations | RetroVault" };

type Row = {
  id: number; created_at: string; release_id: number;
  game_releases: { regional_title: string | null; platforms: { name: string }; games: { slug: string; title: string; release_year: number | null } };
};

export default async function MyRecommendations() {
  await requireRole("user");
  const supabase = await createClient();
  // RLS limits this to the signed-in user's own rows.
  const { data, error } = await supabase
    .from("recommendations")
    .select("id, created_at, release_id, game_releases(regional_title, platforms(name), games(slug, title, release_year))")
    .order("created_at", { ascending: false });
  if (error) throw new Error(`my recommendations failed: ${error.message}`);
  const rows = (data ?? []) as unknown as Row[];

  return (
    <>
      <h1 className="text-3xl font-extrabold">My Recommendations</h1>
      <p className="mb-5 mt-1 text-vault-muted">Your recommendation history, newest first. Removing one updates the rankings straight away.</p>
      {rows.length === 0 ? (
        <p className="text-vault-muted">You haven't recommended anything yet. Open a game and press Recommend.</p>
      ) : (
        <ul className="grid gap-3">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-vault-line bg-vault-card p-4">
              <div>
                <Link href={`/games/${r.game_releases.games.slug}`} className="font-semibold hover:underline">{r.game_releases.games.title}</Link>
                <p className="text-sm text-vault-muted">
                  {r.game_releases.platforms.name} · {r.game_releases.games.release_year ?? "Year unknown"} · recommended {new Date(r.created_at).toLocaleDateString("en-GB")}
                </p>
              </div>
              <RecommendButton releaseId={r.release_id} initialRecommended initialCount={0} showCount={false} signedIn label={r.game_releases.games.title} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
