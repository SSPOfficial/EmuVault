import { notFound } from "next/navigation";
import GameForm from "@/components/admin/GameForm";
import { createClient } from "@/lib/supabase/server";
import { loadFacets } from "@/lib/data/facets";
import { gameForEdit } from "@/lib/data/admin";

export const dynamic = "force-dynamic";

export default async function EditGame({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string }> }) {
  const id = Number((await params).id);
  if (!Number.isInteger(id) || id <= 0) notFound();
  const supabase = await createClient();
  const [initial, { genres, platforms }] = await Promise.all([gameForEdit(supabase, id), loadFacets(supabase)]);
  if (!initial) notFound();
  const saved = (await searchParams).saved === "1";
  return (
    <>
      <h1 className="mb-2 text-3xl font-extrabold">Edit: {initial.title}</h1>
      {saved && <p role="status" className="mb-4 text-emerald-300">Saved.</p>}
      <GameForm key={JSON.stringify(initial)} genres={genres} platforms={platforms} initial={initial} gameId={id} />
    </>
  );
}
