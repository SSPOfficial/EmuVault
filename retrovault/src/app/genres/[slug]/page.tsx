import { notFound } from "next/navigation";
import BrowsePanel from "@/components/BrowsePanel";
import { createClient } from "@/lib/supabase/server";
import type { SearchParams } from "@/lib/discover";

export const dynamic = "force-dynamic";

export default async function GenrePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> }) {
  const { slug } = await params;
  const { data: genre } = await (await createClient()).from("genres").select("slug, name").eq("slug", slug).maybeSingle();
  if (!genre) notFound();
  return (
    <>
      <h1 className="text-3xl font-extrabold">Best of {genre.name}</h1>
      <p className="mb-5 mt-1 text-vault-muted">Ranked by community recommendations. Combine with a console, year or decade below.</p>
      <BrowsePanel basePath={`/genres/${genre.slug}`} searchParams={await searchParams} fixed={{ genre: genre.slug }} />
    </>
  );
}
