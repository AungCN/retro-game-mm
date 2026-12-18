// Number Place — the 9×9 number-placement logic puzzle (often called sudoku). Puzzles are generated locally:
// a random full grid is built, then clues are removed in symmetric pairs while the solution stays unique.

export type Grid = number[]; // 81 cells, 0 = empty, 1–9 = digit
export type Difficulty = 'easy' | 'medium' | 'hard';
export const TARGET_CLUES: Record<Difficulty, number> = { easy: 40, medium: 32, hard: 26 };

export const rowOf = (i: number) => Math.floor(i / 9);
export const colOf = (i: number) => i % 9;
export const boxOf = (i: number) => Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3);

/** Peers of each cell (same row, column or box), precomputed. */
export const PEERS: number[][] = Array.from({ length: 81 }, (_, i) =>
  Array.from({ length: 81 }, (_, j) => j).filter((j) => j !== i && (rowOf(j) === rowOf(i) || colOf(j) === colOf(i) || boxOf(j) === boxOf(i))),
);

export function candidates(grid: Grid, i: number): number[] {
  if (grid[i]) return [];
  const used = new Set(PEERS[i]!.map((j) => grid[j]));
  return [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((d) => !used.has(d));
}

export function conflicts(grid: Grid, i: number): boolean {
  const d = grid[i];
  return Boolean(d) && PEERS[i]!.some((j) => grid[j] === d);
}

/** Counts solutions up to `limit` (backtracking on the cell with the fewest candidates). */
export function countSolutions(grid: Grid, limit = 2): number {
  const g = grid.slice();
  let count = 0;
  const solve = (): boolean => {
    let best = -1;
    let bestCands: number[] = [];
    for (let i = 0; i < 81; i++) {
      if (g[i]) continue;
      const c = candidates(g, i);
      if (c.length === 0) return false;
      if (best === -1 || c.length < bestCands.length) {
        best = i;
        bestCands = c;
        if (c.length === 1) break;
      }
    }
    if (best === -1) {
      count++;
      return count >= limit;
    }
    for (const d of bestCands) {
      g[best] = d;
      if (solve()) return true;
    }
    g[best] = 0;
    return false;
  };
  solve();
  return count;
}

export function solve(grid: Grid): Grid | null {
  const g = grid.slice();
  const go = (): boolean => {
    const i = g.indexOf(0);
    if (i === -1) return true;
    for (const d of candidates(g, i)) {
      g[i] = d;
      if (go()) return true;
    }
    g[i] = 0;
    return false;
  };
  return go() ? g : null;
}

function shuffle<T>(a: T[], random: () => number): T[] {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function generate(difficulty: Difficulty, random: () => number = Math.random): { puzzle: Grid; solution: Grid } {
  const full: Grid = Array(81).fill(0);
  const fill = (): boolean => {
    const i = full.indexOf(0);
    if (i === -1) return true;
    for (const d of shuffle(candidates(full, i), random)) {
      full[i] = d;
      if (fill()) return true;
    }
    full[i] = 0;
    return false;
  };
  fill();
  const puzzle = full.slice();
  let clues = 81;
  const order = shuffle(Array.from({ length: 41 }, (_, i) => i), random); // cells 0..40 and their mirror 80-i
  for (const i of order) {
    if (clues <= TARGET_CLUES[difficulty]) break;
    const j = 80 - i;
    const saved = [puzzle[i]!, puzzle[j]!];
    puzzle[i] = 0;
    puzzle[j] = 0;
    if (countSolutions(puzzle, 2) !== 1) {
      puzzle[i] = saved[0]!;
      puzzle[j] = saved[1]!;
    } else clues -= i === j ? 1 : 2;
  }
  return { puzzle, solution: full };
}

export const isSolved = (grid: Grid, solution: Grid) => grid.every((d, i) => d === solution[i]);
