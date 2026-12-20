// Needs TEST_DATABASE_URL (throwaway Postgres). Skipped otherwise. See README.
import type { Client } from "pg";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { TEST_URL, asUser, clean, connect, createGame, createUser, recommend, resetAndMigrate } from "./helpers";

describe.skipIf(!TEST_URL)("moderation, duplicates and search (database)", () => {
  let c: Client;
  let user: string, mod: string, admin: string;
  beforeAll(async () => { c = await connect(); await resetAndMigrate(c); });
  afterAll(async () => { await c?.end(); });
  beforeEach(async () => {
    await clean(c);
    [user, mod, admin] = await Promise.all(["plain", "mod", "boss"].map((n) => createUser(c, n)));
    await c.query("update profiles set role = 'moderator' where id = $1", [mod]);
    await c.query("update profiles set role = 'admin' where id = $1", [admin]);
  });

  const save = (uid: string, payload: object, id: number | null = null) =>
    asUser(c, uid, async () => (await c.query("select save_game($1::jsonb, $2) as id", [JSON.stringify(payload), id])).rows[0].id as number, "authenticated");
  const sample = { title: "Test Game", status: "published", genres: ["racing"], tags: ["Party Game"], alt_titles: ["TG"],
    releases: [{ platform_slug: "snes", region: "NA", release_date: "1995-05-01" }],
    media: [{ kind: "cover", url: "https://example.com/c.png", attribution: "me" }] };

  describe("permissions", () => {
    it("moderators can save games; regular users and visitors cannot", async () => {
      const id = await save(mod, sample);
      expect(id).toBeGreaterThan(0);
      await expect(save(user, sample)).rejects.toThrow(/forbidden/);
      await expect(asUser(c, null, () => c.query("select save_game($1::jsonb, null)", [JSON.stringify(sample)]), "anon")).rejects.toThrow();
    });

    it("RLS blocks direct writes by regular users", async () => {
      await expect(asUser(c, user, () => c.query("insert into games (slug, title) values ('x','X')"), "authenticated")).rejects.toThrow(/row-level security/);
    });

    it("drafts are visible to moderators but not visitors", async () => {
      await save(mod, { ...sample, status: "draft" });
      const asAnon = await asUser(c, null, async () => (await c.query("select count(*)::int n from games")).rows[0].n, "anon");
      const asMod = await asUser(c, mod, async () => (await c.query("select count(*)::int n from games")).rows[0].n, "authenticated");
      expect([asAnon, asMod]).toEqual([0, 1]);
    });

    it("only admins can change roles, and never their own", async () => {
      const changeRole = (uid: string, target: string, role: string) =>
        asUser(c, uid, () => c.query("select set_user_role($1, $2)", [target, role]), "authenticated");
      await expect(changeRole(mod, user, "moderator")).rejects.toThrow(/forbidden/);
      await expect(changeRole(user, user, "admin")).rejects.toThrow(/forbidden/);
      await changeRole(admin, user, "moderator");
      expect((await c.query("select role from profiles where id = $1", [user])).rows[0].role).toBe("moderator");
      await expect(changeRole(admin, admin, "user")).rejects.toThrow(/cannot_change_own_role/);
    });

    it("users cannot promote themselves through the profile update policy", async () => {
      await expect(asUser(c, user, () => c.query("update profiles set role = 'admin' where id = $1", [user]), "authenticated"))
        .rejects.toThrow(/only administrators can change roles/);
    });
  });

  describe("save_game", () => {
    it("creates the game with genres, tags, alt titles, releases, media and a log entry", async () => {
      const id = await save(mod, sample);
      const g = (await c.query("select slug, status from games where id = $1", [id])).rows[0];
      expect(g).toEqual({ slug: "test-game", status: "published" });
      expect((await c.query("select count(*)::int n from game_genres where game_id=$1", [id])).rows[0].n).toBe(1);
      expect((await c.query("select count(*)::int n from game_tags where game_id=$1", [id])).rows[0].n).toBe(1);
      expect((await c.query("select count(*)::int n from game_titles where game_id=$1", [id])).rows[0].n).toBe(1);
      expect((await c.query("select count(*)::int n from game_releases where game_id=$1", [id])).rows[0].n).toBe(1);
      expect((await c.query("select count(*)::int n from media where game_id=$1", [id])).rows[0].n).toBe(1);
      expect((await c.query("select action from import_logs where game_id=$1", [id])).rows[0].action).toBe("manual_create");
    });

    it("generates unique slugs for same-titled games", async () => {
      await save(mod, sample);
      const second = await save(mod, { ...sample, releases: [{ platform_slug: "nes", region: "NA" }] });
      expect((await c.query("select slug from games where id = $1", [second])).rows[0].slug).toBe("test-game-2");
    });

    it("is atomic: an unknown console rolls back the whole game", async () => {
      await expect(save(mod, { ...sample, releases: [{ platform_slug: "no-such-console" }] })).rejects.toThrow(/unknown_platform/);
      expect((await c.query("select count(*)::int n from games")).rows[0].n).toBe(0);
    });

    it("refuses to publish without a console version", async () => {
      await expect(save(mod, { ...sample, releases: [] })).rejects.toThrow(/release_required/);
    });

    it("editing never deletes existing versions or their recommendations", async () => {
      const id = await save(mod, sample);
      const rel = (await c.query("select id from game_releases where game_id = $1", [id])).rows[0].id;
      await recommend(c, user, rel);
      await save(mod, { ...sample, description: "Edited", releases: [{ platform_slug: "game-boy", region: "NA" }] }, id);
      expect((await c.query("select count(*)::int n from game_releases where game_id = $1", [id])).rows[0].n).toBe(2);
      expect((await c.query("select count(*)::int n from recommendations where release_id = $1", [rel])).rows[0].n).toBe(1);
      expect((await c.query("select description from games where id = $1", [id])).rows[0].description).toBe("Edited");
    });
  });

  describe("duplicate detection", () => {
    const dupes = (uid: string, title: string, provider: string | null = null, pid: string | null = null) =>
      asUser(c, uid, async () => (await c.query("select * from find_duplicate_games($1,$2,$3,null)", [title, provider, pid])).rows, "authenticated");

    it("finds same, near and provider-ID duplicates, and reports their consoles", async () => {
      const id = await save(mod, { ...sample, title: "Sonic the Hedgehog", metadata_provider: "screenscraper", metadata_provider_id: "42" });
      expect((await dupes(mod, "sonic the hedgehog!"))[0]).toMatchObject({ game_id: id, reason: "same title", platforms: ["SNES"] });
      expect((await dupes(mod, "Sonic the Hedgehog 2")).length).toBe(1);
      expect((await dupes(mod, "Totally Different", "screenscraper", "42"))[0].reason).toBe("same provider ID");
      expect(await dupes(mod, "Zelda")).toEqual([]);
    });

    it("is restricted to moderators", async () => {
      await expect(dupes(user, "Anything")).rejects.toThrow(/forbidden/);
    });

    it("the database rejects a second game with the same provider ID", async () => {
      await save(mod, { ...sample, metadata_provider: "screenscraper", metadata_provider_id: "7" });
      await expect(save(mod, { ...sample, title: "Other", metadata_provider: "screenscraper", metadata_provider_id: "7" })).rejects.toThrow(/duplicate key/);
    });
  });

  describe("search", () => {
    const search = async (q: string) => (await c.query("select slug, score from search_games($1)", [q])).rows.map((r) => r.slug as string);
    beforeEach(async () => {
      await save(mod, { title: "Sonic the Hedgehog", developer: "Sonic Team", genres: ["platformer"], status: "published", releases: [{ platform_slug: "mega-drive", region: "NA" }] });
      await save(mod, { title: "Sonic Adventure", alt_titles: ["Sonic Adv"], developer: "Sega", status: "published", releases: [{ platform_slug: "dreamcast", region: "NA" }] });
      await save(mod, { title: "Hidden Draft Racer", status: "draft", releases: [{ platform_slug: "snes", region: "NA" }] });
    });

    it("matches partial titles, with exact/prefix matches ranked first", async () => {
      expect(await search("sonic")).toEqual(expect.arrayContaining(["sonic-the-hedgehog", "sonic-adventure"]));
      expect((await search("sonic adventure"))[0]).toBe("sonic-adventure");
      expect(await search("hedge")).toEqual(["sonic-the-hedgehog"]);
    });
    it("searches alternate titles, developers, genres and consoles", async () => {
      expect(await search("Sonic Adv")).toContain("sonic-adventure");
      expect(await search("Sega")).toContain("sonic-adventure");
      expect(await search("platformer")).toEqual(["sonic-the-hedgehog"]);
      expect(await search("dreamcast")).toEqual(["sonic-adventure"]);
    });
    it("never returns drafts, and treats % and _ literally", async () => {
      expect(await search("racer")).toEqual([]);
      expect(await search("%%")).toEqual([]);
    });
    it("ignores queries shorter than 2 characters", async () => { expect(await search("s")).toEqual([]); });
  });
});
