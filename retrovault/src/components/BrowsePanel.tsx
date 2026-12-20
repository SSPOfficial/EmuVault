import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { loadFacets } from "@/lib/data/facets";
import { DECADES, PAGE_SIZE, SORTS, decadeLabel, parseFilters, queryString, toRpc, type DiscoverFilters, type SearchParams } from "@/lib/discover";
import type { GameCardData } from "@/lib/data/types";
import GameGrid from "./GameGrid";

type Props = { basePath: string; searchParams: SearchParams; fixed?: Partial<DiscoverFilters> };
type Row = GameCardData & { total_count: number };

const field = "w-full rounded-md border border-vault-line bg-vault-card px-2 py-1.5 text-sm";
const triOptions = [["yes", "Yes"], ["no", "No"], ["unknown", "Unknown"]] as const;

function Select({ name, label, value, options, any = "Any" }: { name: string; label: string; value?: string | number; options: readonly (readonly [string, string])[]; any?: string }) {
  return (
    <label className="flex flex-col gap-1 text-sm">{label}
      <select name={name} defaultValue={value === undefined ? "" : String(value)} className={field}>
        <option value="">{any}</option>
        {options.map(([v, l]) => (<option key={v} value={v}>{l}</option>))}
      </select>
    </label>
  );
}

/** Filter form + ranked results + pagination. `fixed` filters come from the page (e.g. a genre page) and are hidden. */
export default async function BrowsePanel({ basePath, searchParams, fixed = {} }: Props) {
  const supabase = await createClient();
  const parsed = parseFilters(searchParams);
  const filters: DiscoverFilters = { ...parsed, ...fixed };
  const hide = new Set(Object.keys(fixed));

  const [facets, result] = await Promise.all([
    loadFacets(supabase),
    supabase.rpc("discover_games", toRpc(filters)),
  ]);
  if (result.error) throw new Error(`discover_games failed: ${result.error.message}`);
  const rows = (result.data ?? []) as Row[];
  const total = Number(rows[0]?.total_count ?? 0);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const href = (page: number) => `${basePath}${queryString(filters, { page }, Object.keys(fixed))}`;
  const advancedActive = Boolean(filters.multiplayer || filters.single_player || filters.local_coop || filters.difficulty || filters.session_length || filters.developer || filters.publisher || filters.tag);
  const manufacturers = [...new Set(facets.platforms.map((p) => p.manufacturer))].sort();

  return (
    <>
      <form method="get" action={basePath} className="mb-6 rounded-lg border border-vault-line bg-vault-card/50 p-4" aria-label="Filter games">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {!hide.has("genre") && <Select name="genre" label="Genre" value={filters.genre} options={facets.genres.map((g) => [g.slug, g.name])} />}
          {!hide.has("platform") && <Select name="platform" label="Console" value={filters.platform} options={facets.platforms.map((p) => [p.slug, p.name])} />}
          {!hide.has("manufacturer") && <Select name="manufacturer" label="Manufacturer" value={filters.manufacturer} options={manufacturers.map((m) => [m, m])} />}
          {!hide.has("year") && <Select name="year" label="Year" value={filters.year} options={facets.years.map((y) => [String(y.release_year), String(y.release_year)])} />}
          {!hide.has("decade") && <Select name="decade" label="Decade" value={filters.decade} options={DECADES.map((d) => [String(d), decadeLabel(d)])} />}
          <Select name="sort" label="Sort by" value={filters.sort} any="Most recommended" options={SORTS.filter((s) => s.value !== "most_recommended").map((s) => [s.value, s.label])} />
          <label className="flex flex-col gap-1 text-sm">Min. recommendations
            <input name="min_recs" type="number" min={0} defaultValue={filters.min_recs ?? ""} className={field} />
          </label>
        </div>
        <details open={advancedActive} className="mt-3">
          <summary className="cursor-pointer text-sm text-vault-muted">More filters</summary>
          <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Select name="single_player" label="Single-player" value={filters.single_player} options={triOptions} />
            <Select name="multiplayer" label="Multiplayer" value={filters.multiplayer} options={triOptions} />
            <Select name="local_coop" label="Local co-op" value={filters.local_coop} options={triOptions} />
            <Select name="difficulty" label="Difficulty" value={filters.difficulty} options={[["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"], ["unknown", "Unknown"]]} />
            <Select name="session_length" label="Session length" value={filters.session_length} options={[["short", "Short"], ["medium", "Medium"], ["long", "Long"], ["unknown", "Unknown"]]} />
            <Select name="tag" label="Community tag" value={filters.tag} options={facets.tags.map((t) => [t.slug, t.name])} />
            <label className="flex flex-col gap-1 text-sm">Developer
              <input name="developer" defaultValue={filters.developer ?? ""} maxLength={80} className={field} />
            </label>
            <label className="flex flex-col gap-1 text-sm">Publisher
              <input name="publisher" defaultValue={filters.publisher ?? ""} maxLength={80} className={field} />
            </label>
          </div>
        </details>
        <div className="mt-4 flex gap-3">
          <button type="submit" className="rounded-md bg-vault-accent px-4 py-1.5 text-sm font-semibold text-black">Apply filters</button>
          <Link href={basePath} className="rounded-md border border-vault-line px-4 py-1.5 text-sm">Reset</Link>
        </div>
      </form>

      <p className="mb-3 text-sm text-vault-muted" aria-live="polite">{total} game{total === 1 ? "" : "s"}</p>
      <GameGrid games={rows} empty={filters.page > 1 ? "No games on this page." : "No games match these filters."} />

      {pages > 1 && (
        <nav aria-label="Pagination" className="mt-8 flex items-center justify-center gap-4 text-sm">
          {filters.page > 1 ? <Link href={href(filters.page - 1)} rel="prev" className="rounded border border-vault-line px-3 py-1">Previous</Link> : <span className="px-3 py-1 text-vault-muted">Previous</span>}
          <span>Page {filters.page} of {pages}</span>
          {filters.page < pages ? <Link href={href(filters.page + 1)} rel="next" className="rounded border border-vault-line px-3 py-1">Next</Link> : <span className="px-3 py-1 text-vault-muted">Next</span>}
        </nav>
      )}
    </>
  );
}
