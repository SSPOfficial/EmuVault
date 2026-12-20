import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { loadFacets } from "@/lib/data/facets";

export const dynamic = "force-dynamic";
export const metadata = { title: "Genres | RetroVault" };

export default async function Genres() {
  const { genres } = await loadFacets(await createClient());
  return (
    <>
      <h1 className="mb-5 text-3xl font-extrabold">Genres</h1>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
        {genres.map((g) => (
          <li key={g.slug}>
            <Link href={`/genres/${g.slug}`} className="block rounded-lg border border-vault-line bg-vault-card p-4 hover:border-vault-accent2">
              <span className="font-semibold">{g.name}</span>
              <span className="block text-sm text-vault-muted">{g.games} game{g.games === 1 ? "" : "s"}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
