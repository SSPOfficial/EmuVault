import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { loadFacets } from "@/lib/data/facets";

export const dynamic = "force-dynamic";
export const metadata = { title: "Best of Year | RetroVault" };

export default async function Years() {
  const { years } = await loadFacets(await createClient());
  return (
    <>
      <h1 className="mb-2 text-3xl font-extrabold">Best of Year</h1>
      <p className="mb-5 text-vault-muted">A page for every release year in the catalogue.</p>
      {years.length === 0 ? <p className="text-vault-muted">No games with a known release year yet.</p> : (
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6">
          {years.map((y) => (
            <li key={y.release_year}>
              <Link href={`/years/${y.release_year}`} className="block rounded-lg border border-vault-line bg-vault-card p-3 text-center hover:border-vault-accent2">
                <span className="text-lg font-bold">{y.release_year}</span>
                <span className="block text-xs text-vault-muted">{y.games} game{y.games === 1 ? "" : "s"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
