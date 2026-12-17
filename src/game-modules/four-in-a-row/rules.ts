// Four in a Row (traditional gravity game; the generic name is used, not any trademarked product name).
// 7 columns × 6 rows; index = row * 7 + col with row 0 at the top. Player 1 moves first.

export const COLS = 7;
export const ROWS = 6;
export type Player = 1 | 2;
export interface FourState {
  board: (0 | Player)[];
  turn: Player;
  last: number | null;
}
export type FourResult = { kind: 'ongoing' } | { kind: 'win'; winner: Player; line: number[] } | { kind: 'draw' };

export const newGame = (): FourState => ({ board: Array(COLS * ROWS).fill(0), turn: 1, last: null });

/** All 69 four-cell windows (horizontal, vertical, two diagonals). */
export const WINDOWS: number[][] = (() => {
  const out: number[][] = [];
  const dirs = [[0, 1], [1, 0], [1, 1], [1, -1]];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++)
      for (const [dr, dc] of dirs) {
        const cells: number[] = [];
        for (let k = 0; k < 4; k++) {
          const rr = r + dr! * k;
          const cc = c + dc! * k;
          if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS) break;
          cells.push(rr * COLS + cc);
        }
        if (cells.length === 4) out.push(cells);
      }
  return out;
})();

export function dropRow(board: FourState['board'], col: number): number {
  for (let r = ROWS - 1; r >= 0; r--) if (board[r * COLS + col] === 0) return r;
  return -1;
}

export function legalColumns(s: FourState): number[] {
  if (result(s).kind !== 'ongoing') return [];
  const out: number[] = [];
  for (let c = 0; c < COLS; c++) if (s.board[c] === 0) out.push(c);
  return out;
}

export function play(s: FourState, col: number): FourState {
  const r = dropRow(s.board, col);
  if (col < 0 || col >= COLS || r < 0) throw new Error('column full');
  const board = s.board.slice();
  board[r * COLS + col] = s.turn;
  return { board, turn: s.turn === 1 ? 2 : 1, last: r * COLS + col };
}

export function result(s: FourState): FourResult {
  for (const w of WINDOWS) {
    const v = s.board[w[0]!];
    if (v !== 0 && w.every((i) => s.board[i] === v)) return { kind: 'win', winner: v as Player, line: w };
  }
  return s.board.every((v) => v !== 0) ? { kind: 'draw' } : { kind: 'ongoing' };
}
