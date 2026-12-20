import type { ListGamesParams } from "./data/types";

export type CollectionSpec = { id: string; title: string; params: (now: Date) => ListGamesParams };

const DAY = 86_400_000;
export const daysAgo = (now: Date, days: number) => new Date(now.getTime() - days * DAY).toISOString();

/** Provisional definition: a "hidden gem" has 1 to HIDDEN_GEM_MAX recommenders. Tune in one place. */
export const HIDDEN_GEM_MAX = 10;

const ranked = { p_sort: "most_recommended" as const, p_min_recs: 1, p_limit: 20 };
const genre = (slug: string, name: string): CollectionSpec => ({
  id: `best-${slug}`, title: `Best of ${name}`, params: () => ({ ...ranked, p_genre: slug }),
});
const decade = (d: number): CollectionSpec => ({
  id: `best-${d}s`, title: `Best of the ${d}s`, params: () => ({ ...ranked, p_decade: d }),
});
const maker = (id: string, title: string, manufacturer: string): CollectionSpec => ({
  id, title, params: () => ({ ...ranked, p_manufacturer: manufacturer }),
});

// Collections only describe filters; rankings are always computed by the database (list_games).
export const HOME_COLLECTIONS: CollectionSpec[] = [
  { id: "most-recommended", title: "Most Recommended of All Time", params: () => ({ ...ranked }) },
  { id: "trending-week", title: "Trending This Week", params: (n) => ({ ...ranked, p_sort: "trending", p_since: daysAgo(n, 7) }) },
  { id: "recently-added", title: "Recently Added", params: () => ({ p_sort: "recently_added", p_limit: 20 }) },
  { id: "hidden-gems", title: "Hidden Gems", params: () => ({ ...ranked, p_max_recs: HIDDEN_GEM_MAX }) },
  genre("racing", "Racing"), genre("platformer", "Platformers"), genre("rpg", "RPGs"), genre("fighting", "Fighting"),
  decade(1980), decade(1990), decade(2000), decade(2010),
  maker("popular-playstation", "Popular PlayStation Games", "Sony"),
  maker("popular-nintendo", "Popular Nintendo Games", "Nintendo"),
  maker("popular-sega", "Popular Sega Games", "Sega"),
  { id: "popular-arcade", title: "Popular Arcade Games", params: () => ({ ...ranked, p_platform: "arcade" }) },
];
