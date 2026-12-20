import { z } from "zod";
import { daysAgo } from "./collections";

export const PAGE_SIZE = 24;
export const DECADES = [1970, 1980, 1990, 2000, 2010, 2020] as const;

export const SORTS = [
  { value: "most_recommended", label: "Most recommended" },
  { value: "trending", label: "Recently trending (30 days)" },
  { value: "newest", label: "Newest release" },
  { value: "oldest", label: "Oldest release" },
  { value: "alphabetical", label: "Alphabetical" },
  { value: "recently_added", label: "Recently added" },
] as const;
export type SortValue = (typeof SORTS)[number]["value"];

export type DiscoverFilters = {
  genre?: string; platform?: string; manufacturer?: string; year?: number; decade?: number;
  developer?: string; publisher?: string; tag?: string;
  multiplayer?: string; single_player?: string; local_coop?: string; difficulty?: string; session_length?: string;
  min_recs?: number; sort: SortValue; page: number;
};
export type SearchParams = Record<string, string | string[] | undefined>;

const slug = z.string().regex(/^[a-z0-9-]{1,60}$/);
const text = z.string().trim().min(1).max(80);
const triState = z.enum(["yes", "no", "unknown"]);
const fields = {
  genre: slug, platform: slug, tag: slug, manufacturer: text, developer: text, publisher: text,
  year: z.coerce.number().int().min(1950).max(2100),
  decade: z.coerce.number().int().min(1950).max(2090).refine((n) => n % 10 === 0),
  multiplayer: triState, single_player: triState, local_coop: triState,
  difficulty: z.enum(["easy", "medium", "hard", "unknown"]),
  session_length: z.enum(["short", "medium", "long", "unknown"]),
  min_recs: z.coerce.number().int().min(0).max(1_000_000),
  sort: z.enum(SORTS.map((s) => s.value) as [SortValue, ...SortValue[]]),
  page: z.coerce.number().int().min(1).max(10_000),
} as const;

/** Parses URL params field by field. Invalid or empty values are dropped, never trusted or guessed. */
export function parseFilters(sp: SearchParams): DiscoverFilters {
  const out: Record<string, unknown> = {};
  for (const [key, schema] of Object.entries(fields)) {
    const raw = Array.isArray(sp[key]) ? sp[key]![0] : sp[key];
    if (raw === undefined || raw === "") continue;
    const r = schema.safeParse(raw);
    if (r.success) out[key] = r.data;
  }
  return { sort: "most_recommended", page: 1, ...out } as DiscoverFilters;
}

export function toRpc(f: DiscoverFilters, now = new Date()) {
  return {
    p_genre: f.genre, p_platform: f.platform, p_manufacturer: f.manufacturer, p_year: f.year, p_decade: f.decade,
    p_developer: f.developer, p_publisher: f.publisher, p_tag: f.tag,
    p_multiplayer: f.multiplayer, p_single_player: f.single_player, p_local_coop: f.local_coop,
    p_difficulty: f.difficulty, p_session_length: f.session_length,
    p_since: f.sort === "trending" ? daysAgo(now, 30) : undefined,
    p_sort: f.sort, p_min_recs: f.min_recs ?? 0, p_limit: PAGE_SIZE, p_offset: (f.page - 1) * PAGE_SIZE,
  };
}

export function queryString(f: DiscoverFilters, overrides: Partial<DiscoverFilters> = {}, omit: string[] = []) {
  const merged = { ...f, ...overrides } as Record<string, unknown>;
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(merged)) {
    if (v === undefined || v === "" || omit.includes(k)) continue;
    if (k === "sort" && v === "most_recommended") continue;
    if (k === "page" && v === 1) continue;
    q.set(k, String(v));
  }
  const s = q.toString();
  return s ? `?${s}` : "";
}

export function decadeLabel(d: number) { return `${d}s`; }
export function parseDecadeSlug(s: string): number | null {
  const m = /^(\d{3})0s$/.exec(s);
  const d = m ? Number(m[1]) * 10 : NaN;
  return (DECADES as readonly number[]).includes(d) ? d : null;
}
