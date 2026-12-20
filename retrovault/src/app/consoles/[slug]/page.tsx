import { notFound } from "next/navigation";
import BrowsePanel from "@/components/BrowsePanel";
import { createClient } from "@/lib/supabase/server";
import type { SearchParams } from "@/lib/discover";

export const dynamic = "force-dynamic";

export default async function ConsolePage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<SearchParams> }) {
  const { slug } = await params;
  const { data: p } = await (await createClient()).from("platforms").select("slug, name, manufacturer, release_year").eq("slug", slug).maybeSingle();
  if (!p) notFound();
  return (
    <>
      <h1 className="text-3xl font-extrabold">{p.name}</h1>
      <p className="mb-5 mt-1 text-vault-muted">{p.manufacturer}{p.release_year ? ` · ${p.release_year}` : ""}. Ranked by recommendations on {p.name} versions only.</p>
      <BrowsePanel basePath={`/consoles/${p.slug}`} searchParams={await searchParams} fixed={{ platform: p.slug }} />
    </>
  );
}
