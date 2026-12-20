import Link from "next/link";
import type { GameCardData } from "@/lib/data/types";

export default function GameCard({ game, fluid = false }: { game: GameCardData; fluid?: boolean }) {
  const consoles = game.platforms.slice(0, 2).join(", ") + (game.platforms.length > 2 ? ` +${game.platforms.length - 2}` : "");
  return (
    <Link href={`/games/${game.slug}`}
      className={`group block ${fluid ? "w-full" : "w-40 shrink-0 snap-start sm:w-48"} overflow-hidden rounded-lg border border-vault-line bg-vault-card transition-transform duration-200 hover:-translate-y-1 focus-visible:-translate-y-1`}>
      <div className="aspect-[3/4] bg-vault-line">
        {game.cover_url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={game.cover_url} alt={`Cover art for ${game.title}`} loading="lazy" className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full items-center justify-center p-3 text-center text-sm text-vault-muted">No cover art</div>
        )}
      </div>
      <div className="p-3">
        <h3 className="line-clamp-2 text-sm font-semibold">{game.title}</h3>
        <p className="mt-1 text-xs text-vault-muted">
          {game.release_year ?? "Year unknown"}{consoles ? ` · ${consoles}` : ""}
        </p>
        <p className="mt-1 text-xs text-vault-accent">{game.recommenders} recommendation{game.recommenders === 1 ? "" : "s"}</p>
      </div>
    </Link>
  );
}
