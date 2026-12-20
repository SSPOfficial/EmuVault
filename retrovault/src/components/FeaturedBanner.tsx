import Link from "next/link";
import type { Featured } from "@/lib/data/games";

export default function FeaturedBanner({ items }: { items: Featured[] }) {
  if (items.length === 0) return null;
  const [lead, ...rest] = items;
  return (
    <section aria-labelledby="featured-heading" className="mb-10">
      <h2 id="featured-heading" className="sr-only">Featured games</h2>
      <div className="relative overflow-hidden rounded-xl border border-vault-line bg-vault-card">
        {lead.background && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={lead.background} alt="" className="absolute inset-0 h-full w-full object-cover opacity-40" />
        )}
        <div className="relative flex min-h-64 flex-col justify-end gap-3 bg-gradient-to-t from-vault-bg via-vault-bg/60 to-transparent p-6 sm:p-10">
          <p className="text-xs font-semibold uppercase tracking-widest text-vault-accent">Featured</p>
          <h3 className="text-3xl font-extrabold sm:text-5xl">{lead.title}</h3>
          {lead.description && <p className="line-clamp-3 max-w-2xl text-vault-muted">{lead.description}</p>}
          <Link href={`/games/${lead.slug}`} className="w-fit rounded-md bg-vault-accent px-4 py-2 font-semibold text-black">View game</Link>
        </div>
      </div>
      {rest.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2 text-sm">
          {rest.map((f) => (<li key={f.slug}><Link className="rounded border border-vault-line px-3 py-1 hover:bg-vault-card" href={`/games/${f.slug}`}>{f.title}</Link></li>))}
        </ul>
      )}
    </section>
  );
}
