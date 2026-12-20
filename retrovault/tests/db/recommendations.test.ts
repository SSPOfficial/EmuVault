// Integration tests against a real Postgres. Set TEST_DATABASE_URL to a THROWAWAY database
// (the schemas are dropped and rebuilt from supabase/migrations). Skipped when it isn't set.
import type { Client } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { TEST_URL, asUser, clean, connect, createGame, createUser, rank, recommend, resetAndMigrate } from "./helpers";

describe.skipIf(!TEST_URL)("recommendations (database)", () => {
  let c: Client;
  beforeAll(async () => { c = await connect(); await resetAndMigrate(c); });
  afterAll(async () => { await c?.end(); });
  beforeEach(async () => { await clean(c); });

  it("creates and removes a recommendation", async () => {
    const u = await createUser(c, "alice");
    const g = await createGame(c, { slug: "a", title: "A", year: 1995, platforms: ["snes"] });
    const on = await recommend(c, u, g.releases.snes);
    expect(on).toMatchObject({ recommended: true, release_recommendations: 1, game_recommenders: 1 });
    const off = await recommend(c, u, g.releases.snes, false);
    expect(off).toMatchObject({ recommended: false, release_recommendations: 0, game_recommenders: 0 });
  });

  it("repeated presses cannot inflate the count (idempotent)", async () => {
    const u = await createUser(c, "alice");
    const g = await createGame(c, { slug: "a", title: "A", year: 1995, platforms: ["snes"] });
    for (let i = 0; i < 5; i++) await recommend(c, u, g.releases.snes);
    const { rows } = await c.query("select count(*)::int n from recommendations");
    expect(rows[0].n).toBe(1);
  });

  it("the database itself rejects a duplicate recommendation", async () => {
    const u = await createUser(c, "alice");
    const g = await createGame(c, { slug: "a", title: "A", year: 1995, platforms: ["snes"] });
    await c.query("insert into recommendations (user_id, release_id) values ($1,$2)", [u, g.releases.snes]);
    await expect(c.query("insert into recommendations (user_id, release_id) values ($1,$2)", [u, g.releases.snes]))
      .rejects.toMatchObject({ code: "23505" });
  });

  it("recommendations from different users change a game's ranking", async () => {
    const [u1, u2, u3] = await Promise.all(["u1", "u2", "u3"].map((n) => createUser(c, n)));
    const a = await createGame(c, { slug: "alpha", title: "Alpha", year: 1995, platforms: ["snes"] });
    const b = await createGame(c, { slug: "beta", title: "Beta", year: 1996, platforms: ["snes"] });

    await recommend(c, u1, a.releases.snes);
    expect((await rank(c, { p_min_recs: 1 })).map((r) => r.slug)).toEqual(["alpha"]);

    await recommend(c, u1, b.releases.snes);
    await recommend(c, u2, b.releases.snes);
    let order = await rank(c, { p_min_recs: 1 });
    expect(order.map((r) => [r.slug, r.recommenders])).toEqual([["beta", 2], ["alpha", 1]]);

    await recommend(c, u2, a.releases.snes);
    await recommend(c, u3, a.releases.snes); // alpha 3, beta 2: ranking flips
    order = await rank(c, { p_min_recs: 1 });
    expect(order.map((r) => [r.slug, r.recommenders])).toEqual([["alpha", 3], ["beta", 2]]);
  });

  it("breaks ties deterministically (title, then id)", async () => {
    const u = await createUser(c, "alice");
    const z = await createGame(c, { slug: "z", title: "Zelda-like", year: 1995, platforms: ["snes"] });
    const a = await createGame(c, { slug: "a", title: "Arcade-like", year: 1995, platforms: ["snes"] });
    await recommend(c, u, z.releases.snes);
    await recommend(c, u, a.releases.snes);
    const first = (await rank(c, { p_min_recs: 1 })).map((r) => r.slug);
    const second = (await rank(c, { p_min_recs: 1 })).map((r) => r.slug);
    expect(first).toEqual(["a", "z"]);
    expect(second).toEqual(first);
  });

  it("does not double-count a user who recommends several releases of one game", async () => {
    const u = await createUser(c, "alice");
    const g = await createGame(c, { slug: "multi", title: "Multi", year: 1995, platforms: ["snes", "game-boy-advance"] });
    await recommend(c, u, g.releases.snes);
    const both = await recommend(c, u, g.releases["game-boy-advance"]);
    expect(both).toMatchObject({ release_recommendations: 1, game_recommenders: 1 });
    expect((await rank(c, { p_min_recs: 1 }))[0]).toMatchObject({ slug: "multi", recommenders: 1 });
  });

  it("platform-specific rankings count only that platform's recommendations", async () => {
    const [u1, u2] = await Promise.all(["u1", "u2"].map((n) => createUser(c, n)));
    const g = await createGame(c, { slug: "multi", title: "Multi", year: 1995, platforms: ["snes", "game-boy-advance"] });
    await recommend(c, u1, g.releases.snes);
    await recommend(c, u2, g.releases["game-boy-advance"]);
    expect((await rank(c, { p_platform: "snes", p_min_recs: 1 }))[0].recommenders).toBe(1);
    expect((await rank(c, { p_min_recs: 1 }))[0].recommenders).toBe(2);
  });

  it("filters by year and decade", async () => {
    const u = await createUser(c, "alice");
    const years = [1995, 1998, 2003];
    for (const y of years) {
      const g = await createGame(c, { slug: `g${y}`, title: `Game ${y}`, year: y, platforms: ["playstation"], genres: ["racing"] });
      await recommend(c, u, g.releases.playstation);
    }
    expect((await rank(c, { p_year: 1998, p_min_recs: 1 })).map((r) => r.slug)).toEqual(["g1998"]);
    expect((await rank(c, { p_decade: 1990, p_min_recs: 1 })).map((r) => r.slug).sort()).toEqual(["g1995", "g1998"]);
    expect((await rank(c, { p_decade: 2000, p_genre: "racing", p_min_recs: 1 })).map((r) => r.slug)).toEqual(["g2003"]);
  });

  it("trending only counts recommendations inside the period", async () => {
    const [u1, u2] = await Promise.all(["u1", "u2"].map((n) => createUser(c, n)));
    const old = await createGame(c, { slug: "old", title: "Old Favourite", year: 1995, platforms: ["snes"] });
    const hot = await createGame(c, { slug: "hot", title: "Hot Right Now", year: 1995, platforms: ["snes"] });
    await recommend(c, u1, old.releases.snes);
    await recommend(c, u2, old.releases.snes);
    await c.query("update recommendations set created_at = now() - interval '40 days' where release_id = $1", [old.releases.snes]);
    await recommend(c, u1, hot.releases.snes);
    const week = await rank(c, { p_sort: "trending", p_since: new Date(Date.now() - 7 * 86400000).toISOString(), p_min_recs: 1 });
    expect(week.map((r) => r.slug)).toEqual(["hot"]);
    const all = await rank(c, { p_min_recs: 1 });
    expect(all[0].slug).toBe("old");
  });

  it("rejects visitors and unpublished games", async () => {
    const u = await createUser(c, "alice");
    const live = await createGame(c, { slug: "live", title: "Live", year: 1995, platforms: ["snes"] });
    const draft = await createGame(c, { slug: "draft", title: "Draft", year: 1995, platforms: ["snes"], status: "draft" });
    await expect(asUser(c, null, () => c.query("select * from set_recommendation($1,true)", [live.releases.snes])))
      .rejects.toThrow(/not_authenticated/);
    await expect(recommend(c, u, draft.releases.snes)).rejects.toThrow(/release_not_found/);
  });

  it("rate limits rapid toggling", async () => {
    const u = await createUser(c, "alice");
    const g = await createGame(c, { slug: "a", title: "A", year: 1995, platforms: ["snes"] });
    for (let i = 0; i < 30; i++) await recommend(c, u, g.releases.snes, i % 2 === 0);
    await expect(recommend(c, u, g.releases.snes)).rejects.toThrow(/rate_limited/);
  });

  it("row-level security: users only see and delete their own recommendations", async () => {
    const [u1, u2] = await Promise.all(["u1", "u2"].map((n) => createUser(c, n)));
    const g = await createGame(c, { slug: "a", title: "A", year: 1995, platforms: ["snes"] });
    await recommend(c, u1, g.releases.snes);
    await recommend(c, u2, g.releases.snes);

    const visible = await asUser(c, u1, async () => (await c.query("select user_id from recommendations")).rows, "authenticated");
    expect(visible.map((r) => r.user_id)).toEqual([u1]);

    const deleted = await asUser(c, u1, async () => (await c.query("delete from recommendations where user_id = $1", [u2])).rowCount, "authenticated");
    expect(deleted).toBe(0);

    await expect(asUser(c, u1, () => c.query("insert into recommendations (user_id, release_id) values ($1,$2)", [u2, g.releases.snes]), "authenticated"))
      .rejects.toThrow();

    const anon = await asUser(c, null, async () => (await c.query("select count(*)::int n from recommendations")).rows[0].n, "anon");
    expect(anon).toBe(0);
  });
});
