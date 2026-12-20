import { notFound } from "next/navigation";
import BrowsePanel from "@/components/BrowsePanel";
import { decadeLabel, parseDecadeSlug, type SearchParams } from "@/lib/discover";

export const dynamic = "force-dynamic";

export default async function DecadePage({ params, searchParams }: { params: Promise<{ decade: string }>; searchParams: Promise<SearchParams> }) {
  const decade = parseDecadeSlug((await params).decade);
  if (decade === null) notFound();
  return (
    <>
      <h1 className="text-3xl font-extrabold">Best of the {decadeLabel(decade)}</h1>
      <p className="mb-5 mt-1 text-vault-muted">Combine with a genre, console or year, e.g. Best Racing Games of the 2000s.</p>
      <BrowsePanel basePath={`/decades/${decadeLabel(decade)}`} searchParams={await searchParams} fixed={{ decade }} />
    </>
  );
}
