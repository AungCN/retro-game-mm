// Five in a Row (gomoku, traditional). 15 × 15; black moves first; five or more in a line wins (freestyle).

export const SIZE = 15;
export type Stone = 1 | 2;
export interface FiveState {
  board: (0 | Stone)[];
  turn: Stone;
  last: number | null;
}
export type FiveResult = { kind: 'ongoing' } | { kind: 'win'; winner: Stone; line: number[] } | { kind: 'draw' };

const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]] as const;
export const newGame = (): FiveState => ({ board: Array(SIZE * SIZE).fill(0), turn: 1, last: null });

export function lineThrough(board: FiveState['board'], idx: number, dr: number, dc: number): number[] {
  const v = board[idx];
  if (!v) return [];
  const r0 = Math.floor(idx / SIZE);
  const c0 = idx % SIZE;
  const cells = [idx];
  for (const sign of [1, -1]) {
    let r = r0 + dr * sign;
    let c = c0 + dc * sign;
    while (r >= 0 && r < SIZE && c >= 0 && c < SIZE && board[r * SIZE + c] === v) {
      cells.push(r * SIZE + c);
      r += dr * sign;
      c += dc * sign;
    }
  }
  return cells;
}

export function play(s: FiveState, idx: number): FiveState {
  if (idx < 0 || idx >= SIZE * SIZE || s.board[idx] !== 0) throw new Error('occupied');
  const board = s.board.slice();
  board[idx] = s.turn;
  return { board, turn: s.turn === 1 ? 2 : 1, last: idx };
}

export function result(s: FiveState): FiveResult {
  if (s.last !== null) {
    for (const [dr, dc] of DIRS) {
      const line = lineThrough(s.board, s.last, dr, dc);
      if (line.length >= 5) return { kind: 'win', winner: s.board[s.last] as Stone, line };
    }
  }
  return s.board.every((v) => v !== 0) ? { kind: 'draw' } : { kind: 'ongoing' };
}

export const legalMoves = (s: FiveState) => (result(s).kind === 'ongoing' ? s.board.flatMap((v, i) => (v === 0 ? [i] : [])) : []);
