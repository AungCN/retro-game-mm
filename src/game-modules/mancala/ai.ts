import { STORE, legalMoves, play, result, type MancalaState, type Side } from './rules';

export type Level = 1 | 2 | 3;
const DEPTH: Record<Level, number> = { 1: 2, 2: 6, 3: 10 };

/** Store difference plus a small bonus for seeds still on your side. */
export function evaluate(s: MancalaState, me: Side): number {
  const them: Side = me === 0 ? 1 : 0;
  const r = result(s);
  if (r.kind !== 'ongoing') {
    const diff = r.score[me] - r.score[them];
    return diff > 0 ? 10_000 + diff : diff < 0 ? -10_000 + diff : 0;
  }
  const side = (who: Side) => (who === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]).reduce((n, p) => n + s.pits[p]!, 0);
  return (s.pits[STORE[me]]! - s.pits[STORE[them]]!) * 4 + (side(me) - side(them));
}

/** Minimax with alpha-beta from `me`'s point of view; extra turns keep the same player maximising/minimising. */
function search(s: MancalaState, depth: number, alpha: number, beta: number, me: Side, nodes: { n: number }): number {
  nodes.n++;
  const moves = legalMoves(s);
  if (depth === 0 || moves.length === 0 || nodes.n > 400_000) return evaluate(s, me);
  if (s.turn === me) {
    let best = -Infinity;
    for (const m of moves) {
      best = Math.max(best, search(play(s, m), depth - 1, alpha, beta, me, nodes));
      alpha = Math.max(alpha, best);
      if (alpha >= beta) break;
    }
    return best;
  }
  let best = Infinity;
  for (const m of moves) {
    best = Math.min(best, search(play(s, m), depth - 1, alpha, beta, me, nodes));
    beta = Math.min(beta, best);
    if (alpha >= beta) break;
  }
  return best;
}

export function chooseMove(s: MancalaState, level: Level, random: () => number = Math.random): number | null {
  const moves = legalMoves(s);
  if (moves.length === 0) return null;
  const me = s.turn;
  const nodes = { n: 0 };
  let best = moves[0]!;
  let bestScore = -Infinity;
  for (const m of moves) {
    const raw = search(play(s, m), DEPTH[level] - 1, -Infinity, Infinity, me, nodes);
    const score = level === 1 ? raw + random() * 8 : raw;
    if (score > bestScore) {
      bestScore = score;
      best = m;
    }
  }
  return best;
}
