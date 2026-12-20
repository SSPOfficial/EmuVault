import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { Client } from "pg";

export const TEST_URL = process.env.TEST_DATABASE_URL;

export async function connect(): Promise<Client> {
  const c = new Client({ connectionString: TEST_URL });
  await c.connect();
  return c;
}

/** Rebuilds the public/auth schemas from the real migration files. Use a throwaway database! */
export async function resetAndMigrate(c: Client) {
  await c.query("drop schema if exists public cascade; drop schema if exists auth cascade; create schema public;");
  await c.query(readFileSync(path.join(__dirname, "bootstrap.sql"), "utf8"));
  const dir = path.join(__dirname, "../../supabase/migrations");
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".sql")).sort()) {
    await c.query(readFileSync(path.join(dir, f), "utf8"));
  }
}

export async function clean(c: Client) {
  await c.query("truncate auth.users, public.games, public.game_releases, public.recommendations, public.rate_limits, public.tags restart identity cascade");
}

export async function createUser(c: Client, username: string): Promise<string> {
  const r = await c.query(
    "insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id",
    [`${username}@example.test`, JSON.stringify({ username })],
  );
  return r.rows[0].id;
}

type GameInput = {
  slug: string; title: string; year: number; platforms: string[]; genres?: string[]; status?: "draft" | "published";
  developer?: string; multiplayer?: "yes" | "no" | "unknown"; tags?: string[]; month?: number;
};

/** Creates a published game with one release per platform slug. Returns release ids keyed by platform slug. */
export async function createGame(c: Client, g: GameInput) {
  const game = await c.query(
    "insert into games (slug, title, original_release_date, status, developer, multiplayer) values ($1,$2,$3,$4,$5,$6) returning id",
    [g.slug, g.title, `${g.year}-${String(g.month ?? 6).padStart(2, "0")}-01`, g.status ?? "published", g.developer ?? null, g.multiplayer ?? "unknown"],
  );
  const gameId: number = game.rows[0].id;
  const releases: Record<string, number> = {};
  for (const p of g.platforms) {
    const r = await c.query(
      "insert into game_releases (game_id, platform_id, release_date) select $1, id, $3 from platforms where slug = $2 returning id",
      [gameId, p, `${g.year}-06-01`],
    );
    releases[p] = r.rows[0].id;
  }
  for (const slug of g.genres ?? []) {
    await c.query("insert into game_genres (game_id, genre_id) select $1, id from genres where slug = $2", [gameId, slug]);
  }
  for (const t of g.tags ?? []) {
    await c.query("insert into tags (slug, name) values ($1, $1) on conflict (slug) do nothing", [t]);
    await c.query("insert into game_tags (game_id, tag_id) select $1, id from tags where slug = $2", [gameId, t]);
  }
  return { gameId, releases };
}

/** Runs fn inside a transaction that behaves like the given signed-in user (auth.uid() = userId). */
export async function asUser<T>(c: Client, userId: string | null, fn: () => Promise<T>, role?: "authenticated" | "anon"): Promise<T> {
  await c.query("begin");
  try {
    if (userId) await c.query("select set_config('request.jwt.claim.sub', $1, true)", [userId]);
    if (role) await c.query(`set local role ${role}`);
    const out = await fn();
    await c.query("commit");
    return out;
  } catch (e) {
    await c.query("rollback");
    throw e;
  }
}

export const recommend = (c: Client, uid: string, releaseId: number, on = true) =>
  asUser(c, uid, async () => (await c.query("select * from set_recommendation($1,$2)", [releaseId, on])).rows[0]);

export const rank = async (c: Client, args: Record<string, unknown> = {}) => {
  const keys = Object.keys(args);
  const sql = `select * from list_games(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})`;
  return (await c.query(sql, keys.map((k) => args[k]))).rows as { slug: string; recommenders: number }[];
};

export const discover = async (c: Client, args: Record<string, unknown> = {}) => {
  const keys = Object.keys(args);
  const sql = `select * from discover_games(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})`;
  return (await c.query(sql, keys.map((k) => args[k]))).rows as { slug: string; recommenders: number; total_count: string }[];
};
