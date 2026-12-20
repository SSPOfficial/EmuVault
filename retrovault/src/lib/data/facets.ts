import type { SupabaseClient } from "@supabase/supabase-js";

export type GenreCount = { slug: string; name: string; games: number };
export type PlatformCount = { slug: string; name: string; manufacturer: string; category: string; platform_year: number | null; generation: number | null; games: number };
export type YearCount = { release_year: number; games: number };

async function rpc<T>(supabase: SupabaseClient, fn: string): Promise<T[]> {
  const { data, error } = await supabase.rpc(fn);
  if (error) throw new Error(`${fn} failed: ${error.message}`);
  return (data ?? []) as T[];
}

export async function loadFacets(supabase: SupabaseClient) {
  const [genres, platforms, years, tags] = await Promise.all([
    rpc<GenreCount>(supabase, "genre_counts"),
    rpc<PlatformCount>(supabase, "platform_counts"),
    rpc<YearCount>(supabase, "available_years"),
    supabase.from("tags").select("slug, name").order("name").limit(300),
  ]);
  return { genres, platforms, years, tags: (tags.data ?? []) as { slug: string; name: string }[] };
}
export type Facets = Awaited<ReturnType<typeof loadFacets>>;
