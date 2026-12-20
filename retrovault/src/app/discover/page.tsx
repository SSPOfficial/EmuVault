import BrowsePanel from "@/components/BrowsePanel";
import type { SearchParams } from "@/lib/discover";

export const dynamic = "force-dynamic";
export const metadata = { title: "Discover | RetroVault" };

export default async function Discover({ searchParams }: { searchParams: Promise<SearchParams> }) {
  return (
    <>
      <h1 className="text-3xl font-extrabold">Discover</h1>
      <p className="mb-5 mt-1 text-vault-muted">Filter by console, genre, era, players and more. Unknown details are shown as unknown, never guessed.</p>
      <BrowsePanel basePath="/discover" searchParams={await searchParams} />
    </>
  );
}
