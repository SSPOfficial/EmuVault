import GameForm from "@/components/admin/GameForm";
import { createClient } from "@/lib/supabase/server";
import { loadFacets } from "@/lib/data/facets";

export const dynamic = "force-dynamic";

export default async function NewGame() {
  const { genres, platforms } = await loadFacets(await createClient());
  return (
    <>
      <h1 className="mb-2 text-3xl font-extrabold">Add a game</h1>
      <p className="mb-6 text-vault-muted">Manual entry. Provider search and import (ScreenScraper, EmuMovies) arrive in Stage 6. Save as a draft first if you want to review it.</p>
      <GameForm genres={genres} platforms={platforms} />
    </>
  );
}
