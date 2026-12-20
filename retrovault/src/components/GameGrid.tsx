import type { GameCardData } from "@/lib/data/types";
import GameCard from "./GameCard";

export default function GameGrid({ games, empty }: { games: GameCardData[]; empty: string }) {
  if (games.length === 0) return <p className="text-vault-muted">{empty}</p>;
  return (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {games.map((g) => (<li key={g.game_id}><GameCard game={g} fluid /></li>))}
    </ul>
  );
}
