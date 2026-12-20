import { describe, expect, it } from "vitest";
import { HOME_COLLECTIONS, HIDDEN_GEM_MAX, daysAgo } from "@/lib/collections";

const now = new Date("2026-12-19T12:00:00Z");
const get = (id: string) => HOME_COLLECTIONS.find((c) => c.id === id)!.params(now);

describe("home collections", () => {
  it("covers every collection required on the homepage", () => {
    expect(HOME_COLLECTIONS.map((c) => c.title)).toEqual(expect.arrayContaining([
      "Most Recommended of All Time", "Trending This Week", "Recently Added", "Hidden Gems",
      "Best of Racing", "Best of Platformers", "Best of RPGs", "Best of Fighting",
      "Best of the 1980s", "Best of the 1990s", "Best of the 2000s", "Best of the 2010s",
      "Popular PlayStation Games", "Popular Nintendo Games", "Popular Sega Games", "Popular Arcade Games",
    ]));
  });
  it("has unique ids", () => {
    expect(new Set(HOME_COLLECTIONS.map((c) => c.id)).size).toBe(HOME_COLLECTIONS.length);
  });
  it("trending week looks back exactly 7 days", () => {
    expect(get("trending-week").p_since).toBe(daysAgo(now, 7));
    expect(get("trending-week").p_since).toBe("2026-12-12T12:00:00.000Z");
  });
  it("hidden gems are bounded, ranked collections", () => {
    expect(get("hidden-gems")).toMatchObject({ p_min_recs: 1, p_max_recs: HIDDEN_GEM_MAX });
  });
  it("decades and genres map to database filters, not fixed lists", () => {
    expect(get("best-1990s").p_decade).toBe(1990);
    expect(get("best-rpg").p_genre).toBe("rpg");
    expect(get("popular-arcade").p_platform).toBe("arcade");
  });
});
