// Needs TEST_DATABASE_URL (throwaway Postgres). Skipped otherwise. See README.
import type { Client } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { TEST_URL, clean, connect, createGame, createUser, discover, recommend, resetAndMigrate } from "./helpers";

describe.skipIf(!TEST_URL)("discover_games (database)", () => {
  let c: Client;
  beforeAll(async () => { c = await connect(); await resetAndMigrate(c); });
  afterAll(async () => { await c?.end(); });
  beforeEach(async () => { await clean(c); });

  async function seed() {
    await createGame(c, { slug: "kart", title: "Kart", year: 2003, month: 3, platforms: ["gamecube"], genres: ["racing"], developer: "Nintendo EAD", multiplayer: "yes", tags: ["party"] });
    await createGame(c, { slug: "quest", title: "Quest", year: 1996, month: 5, platforms: ["snes"], genres: ["rpg"], developer: "Square", multiplayer: "no" });
    await createGame(c, { slug: "mystery", title: "Mystery", year: 2001, month: 9, platforms: ["playstation-2"], genres: ["racing", "action"], developer: "Some Studio" });
  }

  it("sorts by title, newest, oldest and puts unknown dates last", async () => {
    await seed();
    await c.query("insert into games (slug, title, status) values ('nodate','Nodate','published')");
    expect((await discover(c, { p_sort: "alphabetical" })).map((r) => r.slug)).toEqual(["kart", "mystery", "nodate", "quest"]);
    expect((await discover(c, { p_sort: "newest" })).map((r) => r.slug)).toEqual(["kart", "mystery", "quest", "nodate"]);
    expect((await discover(c, { p_sort: "oldest" })).map((r) => r.slug)).toEqual(["quest", "mystery", "kart", "nodate"]);
  });

  it("combines genre, decade and console filters", async () => {
    await seed();
    expect((await discover(c, { p_genre: "racing", p_decade: 2000 })).map((r) => r.slug).sort()).toEqual(["kart", "mystery"]);
    expect((await discover(c, { p_genre: "racing", p_decade: 2000, p_platform: "gamecube" })).map((r) => r.slug)).toEqual(["kart"]);
    expect(await discover(c, { p_genre: "rpg", p_decade: 2000 })).toEqual([]);
  });

  it("filters unknown metadata as 'unknown', not as a guess", async () => {
    await seed();
    expect((await discover(c, { p_multiplayer: "yes" })).map((r) => r.slug)).toEqual(["kart"]);
    expect((await discover(c, { p_multiplayer: "unknown" })).map((r) => r.slug)).toEqual(["mystery"]);
  });

  it("filters by developer (partial, case-insensitive) and tag", async () => {
    await seed();
    expect((await discover(c, { p_developer: "nintendo" })).map((r) => r.slug)).toEqual(["kart"]);
    expect((await discover(c, { p_tag: "party" })).map((r) => r.slug)).toEqual(["kart"]);
  });

  it("paginates with a stable total_count", async () => {
    for (let i = 1; i <= 5; i++) await createGame(c, { slug: `g${i}`, title: `Game ${i}`, year: 1990 + i, platforms: ["snes"] });
    const p1 = await discover(c, { p_sort: "alphabetical", p_limit: 2, p_offset: 0 });
    const p2 = await discover(c, { p_sort: "alphabetical", p_limit: 2, p_offset: 2 });
    const p3 = await discover(c, { p_sort: "alphabetical", p_limit: 2, p_offset: 4 });
    expect([p1, p2, p3].map((p) => p.map((r) => r.slug))).toEqual([["g1", "g2"], ["g3", "g4"], ["g5"]]);
    expect(p1.every((r) => Number(r.total_count) === 5)).toBe(true);
  });

  it("min_recs and most_recommended use distinct recommenders", async () => {
    await seed();
    const [u1, u2] = await Promise.all(["u1", "u2"].map((n) => createUser(c, n)));
    const { rows } = await c.query("select id from game_releases r join games g on g.id=r.game_id where g.slug='kart'");
    await recommend(c, u1, rows[0].id);
    await recommend(c, u2, rows[0].id);
    const top = await discover(c, { p_min_recs: 2 });
    expect(top.map((r) => [r.slug, r.recommenders])).toEqual([["kart", 2]]);
  });

  it("facet functions only count published games", async () => {
    await seed();
    await createGame(c, { slug: "hidden", title: "Hidden", year: 2003, platforms: ["gamecube"], genres: ["racing"], status: "draft" });
    const years = (await c.query("select * from available_years()")).rows;
    expect(years.find((y) => y.release_year === 2003).games).toBe(1);
    const racing = (await c.query("select * from genre_counts() where slug = 'racing'")).rows[0];
    expect(racing.games).toBe(2);
    const gc = (await c.query("select * from platform_counts() where slug = 'gamecube'")).rows[0];
    expect(gc.games).toBe(1);
  });
});
