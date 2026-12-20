import type { SupabaseClient } from "@supabase/supabase-js";
import type { GameFormValues } from "@/lib/admin/schema";

/** Loads a game (draft or published; moderator RLS) in the shape the edit form uses. */
export async function gameForEdit(supabase: SupabaseClient, id: number): Promise<GameFormValues | null> {
  const { data, error } = await supabase
    .from("games")
    .select(`title, description, original_release_date, developer, publisher, status, featured, multiplayer, single_player,
      local_coop, difficulty, session_length, metadata_provider, metadata_provider_id,
      game_genres(genres(slug)), game_tags(tags(name)), game_titles(title),
      game_releases(regional_title, release_date, region, release_type, platforms(slug)),
      media(kind, url, provider, attribution, license_note)`)
    .eq("id", id).maybeSingle();
  if (error) throw new Error(`edit load failed: ${error.message}`);
  if (!data) return null;
  const g = data as any;
  return {
    title: g.title, description: g.description ?? "", original_release_date: g.original_release_date ?? "",
    developer: g.developer ?? "", publisher: g.publisher ?? "", status: g.status, featured: g.featured,
    multiplayer: g.multiplayer, single_player: g.single_player, local_coop: g.local_coop,
    difficulty: g.difficulty, session_length: g.session_length,
    metadata_provider: g.metadata_provider ?? "", metadata_provider_id: g.metadata_provider_id ?? "",
    genres: g.game_genres.map((x: any) => x.genres.slug), tags: g.game_tags.map((x: any) => x.tags.name),
    alt_titles: g.game_titles.map((x: any) => x.title),
    releases: g.game_releases.map((r: any) => ({ platform_slug: r.platforms.slug, regional_title: r.regional_title ?? "", release_date: r.release_date ?? "", region: r.region, release_type: r.release_type })),
    media: g.media.map((m: any) => ({ kind: m.kind, url: m.url, provider: m.provider, attribution: m.attribution ?? "", license_note: m.license_note ?? "" })),
  };
}
