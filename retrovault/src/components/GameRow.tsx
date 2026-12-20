import type { GameCardData } from "@/lib/data/types";
import GameCard from "./GameCard";

export default function GameRow({ id, title, games }: { id: string; title: string; games: GameCardData[] }) {
  return (
    <section aria-labelledby={`row-${id}`} className="mb-10">
      <h2 id={`row-${id}`} className="mb-3 text-xl font-bold">{title}</h2>
      {/* tabIndex makes the scroll area keyboard-scrollable; cards inside are links */}
      <ul tabIndex={0} aria-label={`${title}, scroll horizontally`}
        className="flex snap-x gap-4 overflow-x-auto pb-3 [scrollbar-width:thin]">
        {games.map((g) => (<li key={g.game_id}><GameCard game={g} /></li>))}
      </ul>
    </section>
  );
}
