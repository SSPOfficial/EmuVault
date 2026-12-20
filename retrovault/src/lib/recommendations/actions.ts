"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const input = z.object({ releaseId: z.number().int().positive(), recommend: z.boolean() });

export type RecommendResult =
  | { ok: true; recommended: boolean; releaseCount: number; gameTotal: number }
  | { ok: false; error: string };

/** Validates input server-side, then calls the database function that enforces auth, rate limits and uniqueness. */
export async function setRecommendation(releaseId: number, recommend: boolean): Promise<RecommendResult> {
  const parsed = input.safeParse({ releaseId, recommend });
  if (!parsed.success) return { ok: false, error: "Invalid request." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("set_recommendation", {
    p_release_id: parsed.data.releaseId,
    p_recommend: parsed.data.recommend,
  });
  if (error) {
    if (error.message.includes("not_authenticated")) return { ok: false, error: "Sign in to recommend games." };
    if (error.message.includes("rate_limited")) return { ok: false, error: "Too many actions. Wait a minute and try again." };
    if (error.message.includes("release_not_found")) return { ok: false, error: "That game version isn't available." };
    return { ok: false, error: "Something went wrong. Please try again." };
  }
  const row = Array.isArray(data) ? data[0] : data;
  return {
    ok: true,
    recommended: Boolean(row?.recommended),
    releaseCount: Number(row?.release_recommendations ?? 0),
    gameTotal: Number(row?.game_recommenders ?? 0),
  };
}
