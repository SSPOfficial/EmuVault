import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { loadFacets } from "@/lib/data/facets";

export const dynamic = "force-dynamic";
export const metadata = { title: "Consoles | RetroVault" };

export default async function Consoles() {
  const { platforms } = await loadFacets(await createClient());
  const groups = new Map<string, typeof platforms>();
  for (const p of platforms) groups.set(p.manufacturer, [...(groups.get(p.manufacturer) ?? []), p]);
  return (
    <>
      <h1 className="mb-5 text-3xl font-extrabold">Consoles</h1>
      {[...groups.entries()].map(([maker, list]) => (
        <section key={maker} aria-labelledby={`m-${maker}`} className="mb-8">
          <h2 id={`m-${maker}`} className="mb-3 text-lg font-bold">{maker}</h2>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
            {list.map((p) => (
              <li key={p.slug}>
                <Link href={`/consoles/${p.slug}`} className="block rounded-lg border border-vault-line bg-vault-card p-4 hover:border-vault-accent2">
                  <span className="font-semibold">{p.name}</span>
                  <span className="block text-sm text-vault-muted">{p.platform_year ?? "Year n/a"} · {p.games} game{p.games === 1 ? "" : "s"}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
