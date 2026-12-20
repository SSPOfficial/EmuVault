import { z } from "zod";

const emptyToUndef = (v: unknown) => (typeof v === "string" && v.trim() === "" ? undefined : v);
const opt = <T extends z.ZodTypeAny>(s: T) => z.preprocess(emptyToUndef, s.optional());
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").refine((d) => !Number.isNaN(Date.parse(d)), "Invalid date");
const tri = z.enum(["yes", "no", "unknown"]).default("unknown");

export const releaseSchema = z.object({
  platform_slug: z.string().regex(/^[a-z0-9-]{1,60}$/),
  regional_title: opt(z.string().trim().max(200)),
  release_date: opt(dateStr),
  region: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : "unknown"), z.string().regex(/^(unknown|[A-Za-z]{2,10})$/)),
  release_type: z.enum(["original", "port", "remaster", "remake", "different_version"]).default("original"),
});

export const mediaSchema = z.object({
  kind: z.enum(["cover", "screenshot", "background"]),
  url: z.string().trim().url().max(2000).refine((u) => u.startsWith("https://"), "Image URLs must use https"),
  provider: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : "manual"), z.string().max(60)),
  attribution: opt(z.string().trim().max(300)),
  license_note: opt(z.string().trim().max(500)),
}).refine((m) => Boolean(m.attribution || m.license_note), { message: "Record the source (attribution) or the licence for every image", path: ["attribution"] });

export const gameInputSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: opt(z.string().trim().max(5000)),
  original_release_date: opt(dateStr),
  developer: opt(z.string().trim().max(120)),
  publisher: opt(z.string().trim().max(120)),
  status: z.enum(["draft", "published"]).default("draft"),
  featured: z.boolean().default(false),
  multiplayer: tri, single_player: tri, local_coop: tri,
  difficulty: z.enum(["easy", "medium", "hard", "unknown"]).default("unknown"),
  session_length: z.enum(["short", "medium", "long", "unknown"]).default("unknown"),
  genres: z.array(z.string().regex(/^[a-z0-9-]{1,40}$/)).max(14).default([]),
  tags: z.array(z.string().trim().min(1).max(40)).max(30).default([]),
  alt_titles: z.array(z.string().trim().min(1).max(200)).max(20).default([]),
  releases: z.array(releaseSchema).max(40).default([]),
  media: z.array(mediaSchema).max(30).default([]),
  metadata_provider: opt(z.string().trim().max(60)),
  metadata_provider_id: opt(z.string().trim().max(120)),
}).refine((g) => g.status !== "published" || g.releases.length > 0, { message: "Add at least one console version before publishing", path: ["releases"] })
  .refine((g) => g.releases.every((r, i) => g.releases.findIndex((x) => x.platform_slug === r.platform_slug && x.region === r.region) === i),
    { message: "Each console and region can only be listed once", path: ["releases"] });

export type GameInput = z.infer<typeof gameInputSchema>;
export type GameFormValues = z.input<typeof gameInputSchema>;

export const platformSchema = z.object({
  name: z.string().trim().min(1).max(80),
  slug: z.string().trim().regex(/^[a-z0-9-]{1,60}$/, "Lowercase letters, numbers and dashes only"),
  manufacturer: z.string().trim().min(1).max(80),
  category: z.enum(["console", "handheld", "computer", "arcade"]),
  generation: z.preprocess(emptyToUndef, z.coerce.number().int().min(1).max(12).optional()),
  release_year: z.preprocess(emptyToUndef, z.coerce.number().int().min(1950).max(2100).optional()),
});
export const roleChangeSchema = z.object({ userId: z.string().uuid(), role: z.enum(["user", "moderator", "admin"]) });
