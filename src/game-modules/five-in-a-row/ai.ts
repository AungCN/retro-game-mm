import { SIZE, play, result, type FiveState, type Stone } from './rules';

export type Level = 1 | 2 | 3;
const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]] as const;

/** Value of the line pattern made by placing `who` at idx (count of stones in a row and how many ends are open). */
function patternValue(count: number, open: number): number {
  if (count >= 5) return 1_000_000;
  if (open === 0) return 0;
  if (count === 4) return open === 2 ? 100_000 : 12_000;
  if (count === 3) return open === 2 ? 10_000 : 800;
  if (count === 2) return open === 2 ? 600 : 60;
  return open === 2 ? 20 : 4;
}

export function cellValue(board: FiveState['board'], idx: number, who: Stone): number {
  const r0 = Math.floor(idx / SIZE);
  const c0 = idx % SIZE;
  let total = 0;
  for (const [dr, dc] of DIRS) {
    let count = 1;
    let open = 0;
    for (const sign of [1, -1]) {
      let r = r0 + dr * sign;
      let c = c0 + dc * sign;
      while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r * SIZE + c] === who) {
        count++;
        r += dr * sign;
        c += dc * sign;
      }
      if (r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r * SIZE + c] === 0) open++;
    }
    total += patternValue(count, open);
  }
  return total;
}

/** Empty cells within two of an existing stone (or the centre on an empty board). */
export function candidates(board: FiveState['board']): number[] {
  const out = new Set<number>();
  board.forEach((v, i) => {
    if (!v) return;
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;
    for (let dr = -2; dr <= 2; dr++)
      for (let dc = -2; dc <= 2; dc++) {
        const rr = r + dr;
        const cc = c + dc;
        if (rr >= 0 && rr < SIZE && cc >= 0 && cc < SIZE && board[rr * SIZE + cc] === 0) out.add(rr * SIZE + cc);
      }
  });
  if (out.size === 0) out.add(Math.floor(SIZE / 2) * SIZE + Math.floor(SIZE / 2));
  return [...out];
}

function scored(s: FiveState): { idx: number; value: number }[] {
  const me = s.turn;
  const them: Stone = me === 1 ? 2 : 1;
  return candidates(s.board)
    .map((idx) => ({ idx, value: cellValue(s.board, idx, me) * 1.1 + cellValue(s.board, idx, them) }))
    .sort((a, b) => b.value - a.value);
}

export function chooseMove(s: FiveState, level: Level, random: () => number = Math.random): number | null {
  if (result(s).kind !== 'ongoing') return null;
  const ranked = scored(s);
  if (ranked.length === 0) return null;
  if (level === 1) {
    const pool = ranked.slice(0, 4);
    return pool[Math.floor(random() * pool.length)]!.idx;
  }
  if (level === 2) return ranked[0]!.idx;
  // Hard: look one reply ahead over the strongest candidates.
  let best = ranked[0]!.idx;
  let bestScore = -Infinity;
  for (const { idx, value } of ranked.slice(0, 10)) {
    const next = play(s, idx);
    if (result(next).kind === 'win') return idx;
    const reply = scored(next)[0];
    const score = value - (reply ? reply.value * 0.9 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = idx;
    }
  }
  return best;
}
