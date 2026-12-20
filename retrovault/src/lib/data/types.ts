export type GameCardData = {
  game_id: number;
  slug: string;
  title: string;
  release_year: number | null;
  developer: string | null;
  cover_url: string | null;
  recommenders: number;
  platforms: string[];
  date_added: string;
};

export type ListGamesParams = {
  p_genre?: string;
  p_platform?: string;
  p_manufacturer?: string;
  p_year?: number;
  p_decade?: number;
  p_since?: string;
  p_sort?: "most_recommended" | "trending" | "recently_added";
  p_min_recs?: number;
  p_max_recs?: number;
  p_limit?: number;
  p_offset?: number;
};
