import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { gameBySlug, similarGames } from "@/lib/data/games";
import GameRow from "@/components/GameRow";
import RecommendButton from "@/components/RecommendButton";
import { getCurrentUser } from "@/lib/auth/session";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const found = await gameBySlug(await createClient(), slug);
  return { title: found ? `${found.game.title} | RetroVault` : "Game not found | RetroVault" };
}

const label = (v: string) => (v === "unknown" ? "Unknown" : v[0].toUpperCase() + v.slice(1));

export default async function GamePage({ params }: Props) {
  const { slug } = await params;
  const supabase = await createClient();
  const found = await gameBySlug(supabase, slug);
  if (!found) notFound();
  const { game, releaseCounts, totalRecommenders } = found;
  const similar = await similarGames(supabase, game.id);
  const user = await getCurrentUser();
  let mine = new Set<number>();
  if (user && game.game_releases.length > 0) {
    // RLS returns only the signed-in user's own recommendations.
    const { data } = await supabase.from("recommendations").select("release_id").in("release_id", game.game_releases.map((r) => r.id));
    mine = new Set((data ?? []).map((r: { release_id: number }) => r.release_id));
  }

  const cover = game.media.find((m) => m.kind === "cover");
  const shots = game.media.filter((m) => m.kind === "screenshot");
  const releases = [...game.game_releases].sort((a, b) => (a.release_date ?? "9999").localeCompare(b.release_date ?? "9999"));
  const facts: [string, string][] = [
    ["Developer", game.developer ?? "Unknown"], ["Publisher", game.publisher ?? "Unknown"],
    ["Original release", game.release_year ? String(game.release_year) : "Unknown"],
    ["Single-player", label(game.single_player)], ["Multiplayer", label(game.multiplayer)],
    ["Local co-op", label(game.local_coop)], ["Difficulty", label(game.difficulty)], ["Session length", label(game.session_length)],
  ];

  return (
    <article>
      <div className="flex flex-col gap-8 md:flex-row">
        <div className="w-full max-w-xs shrink-0">
          {cover ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover.url} alt={`Cover art for ${game.title}`} className="w-full rounded-lg border border-vault-line" />
          ) : (
            <div className="flex aspect-[3/4] items-center justify-center rounded-lg border border-vault-line bg-vault-card text-vault-muted">No cover art</div>
          )}
          {cover && <p className="mt-1 text-xs text-vault-muted">Image: {cover.attribution ?? cover.provider}</p>}
        </div>
        <div className="flex-1">
          <h1 className="text-3xl font-extrabold sm:text-4xl">{game.title}</h1>
          <p className="mt-2 text-vault-accent" aria-live="polite">
            {totalRecommenders} recommendation{totalRecommenders === 1 ? "" : "s"}
          </p>
          <p className="mt-4 max-w-2xl text-vault-muted">{game.description ?? "No description yet."}</p>

          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Genres">
            {game.game_genres.map((g) => (<li key={g.genres.slug} className="rounded-full bg-vault-accent2/20 px-3 py-1 text-sm">{g.genres.name}</li>))}
          </ul>
          {game.game_tags.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-2" aria-label="Community tags">
              {game.game_tags.map((t) => (<li key={t.tags.slug} className="rounded-full border border-vault-line px-3 py-1 text-sm text-vault-muted">#{t.tags.name}</li>))}
            </ul>
          )}

          <dl className="mt-6 grid grid-cols-2 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
            {facts.map(([k, v]) => (<div key={k}><dt className="text-vault-muted">{k}</dt><dd className="font-medium">{v}</dd></div>))}
          </dl>
          <p className="mt-6 text-sm text-vault-muted">Recommendations attach to a specific version. Use the buttons under "Available versions".</p>
        </div>
      </div>

      <section aria-labelledby="versions" className="mt-10">
        <h2 id="versions" className="mb-3 text-xl font-bold">Available versions</h2>
        {releases.length === 0 ? <p className="text-vault-muted">No console versions listed.</p> : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {releases.map((r) => (
              <li key={r.id} className="rounded-lg border border-vault-line bg-vault-card p-3">
                <p className="font-semibold">{r.platforms.name}{r.regional_title ? `: ${r.regional_title}` : ""}</p>
                <p className="text-sm text-vault-muted">
                  {r.region === "unknown" ? "Region unknown" : r.region} · {r.release_date ?? "Date unknown"} · {r.release_type.replace("_", " ")}
                </p>
                <div className="mt-2">
                  <RecommendButton releaseId={r.id} initialRecommended={mine.has(r.id)} initialCount={releaseCounts.get(r.id) ?? 0}
                    signedIn={Boolean(user)} label={r.platforms.name} />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {shots.length > 0 && (
        <section aria-labelledby="shots" className="mt-10">
          <h2 id="shots" className="mb-3 text-xl font-bold">Screenshots</h2>
          <ul tabIndex={0} aria-label="Screenshots, scroll horizontally" className="flex snap-x gap-3 overflow-x-auto pb-3">
            {shots.map((s, i) => (
              <li key={s.url} className="shrink-0 snap-start">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={s.url} alt={`${game.title} screenshot ${i + 1}`} loading="lazy" className="h-48 rounded-lg border border-vault-line" />
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-10">
        {similar.length > 0 && <GameRow id="similar" title="Similar games" games={similar} />}
      </div>
    </article>
  );
}
