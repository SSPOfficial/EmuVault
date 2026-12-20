import PlatformForm from "@/components/admin/PlatformForm";
import { requireRole } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { loadFacets } from "@/lib/data/facets";

export const dynamic = "force-dynamic";

export default async function Platforms() {
  await requireRole("admin");
  const { platforms } = await loadFacets(await createClient());
  return (
    <>
      <h1 className="mb-4 text-3xl font-extrabold">Consoles</h1>
      <h2 className="mb-2 text-lg font-bold">Add a console or system</h2>
      <PlatformForm />
      <h2 className="mb-2 mt-8 text-lg font-bold">Existing ({platforms.length})</h2>
      <ul className="grid gap-1 text-sm sm:grid-cols-2">
        {platforms.map((p) => (<li key={p.slug}>{p.name} <span className="text-vault-muted">· {p.manufacturer} · {p.games} games</span></li>))}
      </ul>
    </>
  );
}
