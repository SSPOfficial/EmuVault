import { describe, expect, it } from "vitest";
import { PAGE_SIZE, parseDecadeSlug, parseFilters, queryString, toRpc } from "@/lib/discover";

describe("parseFilters", () => {
  it("applies defaults", () => expect(parseFilters({})).toEqual({ sort: "most_recommended", page: 1 }));
  it("drops invalid and empty values instead of trusting them", () => {
    const f = parseFilters({ genre: "RPG; drop table", year: "abc", decade: "1995", sort: "hacked", page: "-4", multiplayer: "", difficulty: "hard" });
    expect(f).toEqual({ sort: "most_recommended", page: 1, difficulty: "hard" });
  });
  it("accepts valid combined filters", () => {
    expect(parseFilters({ genre: "racing", decade: "2000", platform: "playstation-2", multiplayer: "unknown", page: "3" }))
      .toMatchObject({ genre: "racing", decade: 2000, platform: "playstation-2", multiplayer: "unknown", page: 3 });
  });
  it("uses the first value when a param is repeated", () => expect(parseFilters({ genre: ["rpg", "racing"] }).genre).toBe("rpg"));
});

describe("toRpc / queryString", () => {
  it("computes the page offset", () => {
    expect(toRpc(parseFilters({ page: "3" })).p_offset).toBe(2 * PAGE_SIZE);
  });
  it("sets a 30 day window only for trending", () => {
    const now = new Date("2026-12-20T00:00:00Z");
    expect(toRpc(parseFilters({ sort: "trending" }), now).p_since).toBe("2026-11-20T00:00:00.000Z");
    expect(toRpc(parseFilters({ sort: "newest" }), now).p_since).toBeUndefined();
  });
  it("keeps URLs clean and omits fixed filters", () => {
    const f = parseFilters({ genre: "rpg", decade: "1990", page: "2" });
    expect(queryString(f, { page: 3 }, ["genre"])).toBe("?decade=1990&page=3");
    expect(queryString(parseFilters({}))).toBe("");
  });
});

describe("parseDecadeSlug", () => {
  it("accepts the supported decades", () => expect(parseDecadeSlug("1990s")).toBe(1990));
  it("rejects everything else", () => {
    for (const bad of ["1995s", "1990", "1960s", "2030s", "abc"]) expect(parseDecadeSlug(bad)).toBeNull();
  });
});
