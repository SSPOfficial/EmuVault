import type { SupabaseClient } from "@supabase/supabase-js";
import type { GameCardData, ListGamesParams } from "./types";

export async function listGames(supabase: SupabaseClient, params: ListGamesParams): Promise<GameCardData[]> {
  const { data, error } = await supabase.rpc("list_games", params);
  if (error) throw new Error(`list_games failed: ${error.message}`);
  return (data ?? []) as GameCardData[];
}

export async function similarGames(supabase: SupabaseClient, gameId: number, limit = 12): Promise<GameCardData[]> {
  const { data, error } = await supabase.rpc("similar_games", { p_game_id: gameId, p_limit: limit });
  if (error) throw new Error(`similar_games failed: ${error.message}`);
  return (data ?? []) as GameCardData[];
}

export type Featured = { slug: string; title: string; description: string | null; background: string | null; cover: string | null };

/** Featured games are curated by moderators via games.featured (set in Stage 5). */
export async function featuredGames(supabase: SupabaseClient, limit = 5): Promise<Featured[]> {
  const { data, error } = await supabase
    .from("games")
    .select("slug, title, description, media(kind, url)")
    .eq("featured", true).eq("status", "published")
    .order("date_added", { ascending: false }).limit(limit);
  if (error) throw new Error(`featured failed: ${error.message}`);
  return (data ?? []).map((g: any) => ({
    slug: g.slug, title: g.title, description: g.description,
    background: g.media?.find((m: any) => m.kind === "background")?.url ?? null,
    cover: g.media?.find((m: any) => m.kind === "cover")?.url ?? null,
  }));
}

export type GameDetail = {
  id: number; slug: string; title: string; description: string | null;
  original_release_date: string | null; release_year: number | null;
  developer: string | null; publisher: string | null;
  multiplayer: string; single_player: string; local_coop: string; difficulty: string; session_length: string;
  game_genres: { genres: { name: string; slug: string } }[];
  game_tags: { tags: { name: string; slug: string } }[];
  game_releases: { id: number; regional_title: string | null; region: string; release_date: string | null; release_type: string; platforms: { name: string; slug: string } }[];
  media: { kind: "cover" | "screenshot" | "background"; url: string; provider: string; attribution: string | null }[];
};

export async function gameBySlug(supabase: SupabaseClient, slug: string) {
  const { data: game, error } = await supabase
    .from("games")
    .select(`id, slug, title, description, original_release_date, release_year, developer, publisher,
      multiplayer, single_player, local_coop, difficulty, session_length,
      game_genres(genres(name, slug)), game_tags(tags(name, slug)),
      game_releases(id, regional_title, region, release_date, release_type, platforms(name, slug)),
      media(kind, url, provider, attribution)`)
    .eq("slug", slug).eq("status", "published").maybeSingle();
  if (error) throw new Error(`game lookup failed: ${error.message}`);
  if (!game) return null;
  const detail = game as unknown as GameDetail;

  const [{ data: perRelease }, { data: total }] = await Promise.all([
    supabase.from("release_recommendation_counts").select("release_id, recommendations").eq("game_id", detail.id),
    supabase.from("game_recommendation_totals").select("recommenders").eq("game_id", detail.id).maybeSingle(),
  ]);
  const counts = new Map<number, number>((perRelease ?? []).map((r: any) => [r.release_id, r.recommendations]));
  return { game: detail, releaseCounts: counts, totalRecommenders: (total as any)?.recommenders ?? 0 };
}
