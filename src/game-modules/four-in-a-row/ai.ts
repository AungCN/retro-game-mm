import { COLS, WINDOWS, legalColumns, play, result, type FourState, type Player } from './rules';

export type Level = 1 | 2 | 3;
const DEPTH: Record<Level, number> = { 1: 2, 2: 5, 3: 8 };
const ORDER = [3, 2, 4, 1, 5, 0, 6];
const WIN = 1_000_000;

/** Window scoring written for this project: open threes and twos matter, the centre column helps. */
export function evaluate(s: FourState, me: Player): number {
  const them: Player = me === 1 ? 2 : 1;
  let score = 0;
  for (const w of WINDOWS) {
    let mine = 0;
    let theirs = 0;
    for (const i of w) {
      if (s.board[i] === me) mine++;
      else if (s.board[i] === them) theirs++;
    }
    if (mine && theirs) continue;
    if (mine === 3) score += 50;
    else if (mine === 2) score += 8;
    if (theirs === 3) score -= 60;
    else if (theirs === 2) score -= 8;
  }
  for (let r = 0; r < 6; r++) {
    const v = s.board[r * COLS + 3];
    if (v === me) score += 6;
    else if (v === them) score -= 6;
  }
  return score;
}

function search(s: FourState, depth: number, alpha: number, beta: number, ply: number, nodes: { n: number }): number {
  nodes.n++;
  const r = result(s);
  if (r.kind === 'win') return -(WIN - ply); // the previous mover won
  if (r.kind === 'draw') return 0;
  if (depth === 0 || nodes.n > 400_000) return evaluate(s, s.turn);
  for (const c of ORDER) {
    if (s.board[c] !== 0) continue;
    const v = -search(play(s, c), depth - 1, -beta, -alpha, ply + 1, nodes);
    if (v >= beta) return beta;
    if (v > alpha) alpha = v;
  }
  return alpha;
}

export function chooseMove(s: FourState, level: Level, random: () => number = Math.random): number | null {
  const cols = legalColumns(s);
  if (cols.length === 0) return null;
  const nodes = { n: 0 };
  let best = cols[0]!;
  let bestScore = -Infinity;
  for (const c of ORDER.filter((x) => cols.includes(x))) {
    const raw = -search(play(s, c), DEPTH[level] - 1, -Infinity, level === 1 ? Infinity : -bestScore, 1, nodes);
    const score = level === 1 ? raw + random() * 30 : raw;
    if (score > bestScore) {
      bestScore = score;
      best = c;
    }
  }
  return best;
}
