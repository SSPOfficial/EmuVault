import { describe, expect, it } from "vitest";
import { hasRole } from "@/lib/auth/roles";
import { signupSchema } from "@/lib/auth/validation";

describe("hasRole", () => {
  it("rejects visitors", () => expect(hasRole(null, "user")).toBe(false));
  it("lets users act as users only", () => {
    expect(hasRole("user", "user")).toBe(true);
    expect(hasRole("user", "moderator")).toBe(false);
  });
  it("lets moderators moderate but not administer", () => {
    expect(hasRole("moderator", "moderator")).toBe(true);
    expect(hasRole("moderator", "admin")).toBe(false);
  });
  it("lets admins do everything", () => expect(hasRole("admin", "moderator")).toBe(true));
});

describe("signupSchema", () => {
  const ok = { username: "retro_fan", email: "a@b.co", password: "correct-horse-1" };
  it("accepts valid input", () => expect(signupSchema.safeParse(ok).success).toBe(true));
  it("rejects bad usernames", () => expect(signupSchema.safeParse({ ...ok, username: "a b" }).success).toBe(false));
  it("rejects short passwords", () => expect(signupSchema.safeParse({ ...ok, password: "short" }).success).toBe(false));
});
