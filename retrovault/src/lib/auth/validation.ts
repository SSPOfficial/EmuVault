import { z } from "zod";

export const usernameSchema = z.string().trim().regex(/^[A-Za-z0-9_]{3,24}$/, "3-24 letters, numbers or underscores");
export const loginSchema = z.object({ email: z.string().trim().email(), password: z.string().min(1) });
export const signupSchema = z.object({
  username: usernameSchema,
  email: z.string().trim().email(),
  password: z.string().min(10, "Use at least 10 characters").max(128),
});
