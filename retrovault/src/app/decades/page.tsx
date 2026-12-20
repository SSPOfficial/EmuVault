import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { loadFacets } from "@/lib/data/facets";
import { DECADES, decadeLabel } from "@/lib/discover";

export const dynamic = "force-dynamic";
export const metadata = { title: "Best of Decade | RetroVault" };

export default async function Decades() {
  const { years } = await loadFacets(await createClient());
  const count = (d: number) => years.filter((y) => y.release_year >= d && y.release_year < d + 10).reduce((n, y) => n + y.games, 0);
  return (
    <>
      <h1 className="mb-5 text-3xl font-extrabold">Best of Decade</h1>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {DECADES.map((d) => (
          <li key={d}>
            <Link href={`/decades/${decadeLabel(d)}`} className="block rounded-lg border border-vault-line bg-vault-card p-5 hover:border-vault-accent2">
              <span className="text-xl font-bold">The {decadeLabel(d)}</span>
              <span className="block text-sm text-vault-muted">{count(d)} games</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
