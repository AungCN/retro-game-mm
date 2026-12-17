// Slide Puzzle (the traditional 15-puzzle, 1870s). Tiles 1..n²-1 and a gap (0). Shuffled by random legal moves
// from the solved position, so every puzzle is solvable.

export interface SlideState {
  size: 3 | 4;
  tiles: number[];
  moves: number;
}

export const solvedTiles = (size: number) => [...Array.from({ length: size * size - 1 }, (_, i) => i + 1), 0];
export const isSolved = (s: SlideState) => s.tiles.every((t, i) => t === solvedTiles(s.size)[i]);

export function neighbours(size: number, i: number): number[] {
  const r = Math.floor(i / size);
  const c = i % size;
  return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([rr, cc]) => rr! >= 0 && rr! < size && cc! >= 0 && cc! < size).map(([rr, cc]) => rr! * size + cc!);
}

export function canMove(s: SlideState, i: number) {
  return neighbours(s.size, i).includes(s.tiles.indexOf(0)) && s.tiles[i] !== 0;
}

export function move(s: SlideState, i: number): SlideState {
  if (!canMove(s, i)) throw new Error('tile cannot move');
  const tiles = s.tiles.slice();
  const gap = tiles.indexOf(0);
  [tiles[gap], tiles[i]] = [tiles[i]!, 0];
  return { size: s.size, tiles, moves: s.moves + 1 };
}

export function shuffled(size: 3 | 4, random: () => number = Math.random, steps = size === 3 ? 80 : 200): SlideState {
  let s: SlideState = { size, tiles: solvedTiles(size), moves: 0 };
  let prevGap = -1;
  for (let k = 0; k < steps; k++) {
    const gap = s.tiles.indexOf(0);
    const options = neighbours(size, gap).filter((n) => n !== prevGap);
    const pick = options[Math.floor(random() * options.length)]!;
    prevGap = gap;
    s = move(s, pick);
  }
  if (isSolved(s)) return shuffled(size, random, steps);
  return { ...s, moves: 0 };
}

/** Parity check: a state is reachable from solved iff this holds (used to validate saved states). */
export function isSolvable(size: number, tiles: number[]): boolean {
  const seq = tiles.filter((t) => t !== 0);
  let inversions = 0;
  for (let i = 0; i < seq.length; i++) for (let j = i + 1; j < seq.length; j++) if (seq[i]! > seq[j]!) inversions++;
  if (size % 2 === 1) return inversions % 2 === 0;
  const gapRowFromBottom = size - Math.floor(tiles.indexOf(0) / size);
  return (inversions + gapRowFromBottom) % 2 === 1;
}
