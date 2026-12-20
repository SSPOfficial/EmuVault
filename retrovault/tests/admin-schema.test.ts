import { describe, expect, it } from "vitest";
import { gameInputSchema, mediaSchema, platformSchema } from "@/lib/admin/schema";
import { slugify } from "@/lib/slug";

const base = { title: "Super Game", releases: [{ platform_slug: "snes", region: "NA" }] };

describe("gameInputSchema", () => {
  it("accepts a minimal valid game and defaults unknowns", () => {
    const g = gameInputSchema.parse(base);
    expect(g).toMatchObject({ status: "draft", multiplayer: "unknown", difficulty: "unknown", featured: false });
  });
  it("requires a title", () => expect(gameInputSchema.safeParse({ ...base, title: "  " }).success).toBe(false));
  it("cannot publish without a console version", () => {
    expect(gameInputSchema.safeParse({ title: "X", status: "published" }).success).toBe(false);
    expect(gameInputSchema.safeParse({ ...base, status: "published" }).success).toBe(true);
  });
  it("rejects duplicate console/region pairs", () => {
    const r = { platform_slug: "snes", region: "NA" };
    expect(gameInputSchema.safeParse({ title: "X", releases: [r, r] }).success).toBe(false);
  });
  it("rejects malformed dates and unknown enum values", () => {
    expect(gameInputSchema.safeParse({ ...base, original_release_date: "1996-13-45" }).success).toBe(false);
    expect(gameInputSchema.safeParse({ ...base, difficulty: "nightmare" }).success).toBe(false);
  });
  it("treats blank optional strings as unknown (undefined), not as empty values", () => {
    const g = gameInputSchema.parse({ ...base, developer: "  ", original_release_date: "" });
    expect(g.developer).toBeUndefined();
    expect(g.original_release_date).toBeUndefined();
  });
});

describe("mediaSchema (metadata import validation)", () => {
  const ok = { kind: "cover", url: "https://example.com/a.png", attribution: "Photo by the owner" };
  it("accepts https images with a recorded source", () => expect(mediaSchema.safeParse(ok).success).toBe(true));
  it("rejects non-https URLs", () => {
    expect(mediaSchema.safeParse({ ...ok, url: "http://example.com/a.png" }).success).toBe(false);
    expect(mediaSchema.safeParse({ ...ok, url: "javascript:alert(1)" }).success).toBe(false);
  });
  it("requires attribution or a licence note for every image", () => {
    expect(mediaSchema.safeParse({ kind: "cover", url: "https://example.com/a.png" }).success).toBe(false);
    expect(mediaSchema.safeParse({ kind: "cover", url: "https://example.com/a.png", license_note: "CC-BY 4.0" }).success).toBe(true);
  });
});

describe("platformSchema", () => {
  it("validates slugs and optional numbers", () => {
    expect(platformSchema.safeParse({ name: "Vectrex", slug: "vectrex", manufacturer: "GCE", category: "console", generation: "", release_year: "1982" }).success).toBe(true);
    expect(platformSchema.safeParse({ name: "X", slug: "Bad Slug", manufacturer: "Y", category: "console" }).success).toBe(false);
  });
});

describe("slugify", () => {
  it("normalises titles", () => {
    expect(slugify("Sonic the Hedgehog 2")).toBe("sonic-the-hedgehog-2");
    expect(slugify("  Zelda: A Link to the Past!  ")).toBe("zelda-a-link-to-the-past");
  });
});
