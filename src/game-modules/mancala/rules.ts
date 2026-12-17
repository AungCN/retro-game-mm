// Mancala, Kalah rules (traditional sowing game): 6 pits per side, 4 seeds each.
// Indices: 0–5 player 0's pits (left → right), 6 = player 0's store, 7–12 player 1's pits, 13 = player 1's store.
// Sowing is counter-clockwise and skips the opponent's store. Last seed in own store → move again. Last seed in an
// own empty pit with seeds opposite → capture both. When either side is empty, each player keeps their remaining seeds.

export type Side = 0 | 1;
export interface MancalaState {
  pits: number[]; // length 14
  turn: Side;
  last: number | null;
}
export type MancalaResult = { kind: 'ongoing' } | { kind: 'win'; winner: Side; score: [number, number] } | { kind: 'draw'; score: [number, number] };

export const STORE: Record<Side, number> = { 0: 6, 1: 13 };
export const pitsOf = (side: Side) => (side === 0 ? [0, 1, 2, 3, 4, 5] : [7, 8, 9, 10, 11, 12]);
export const opposite = (pit: number) => 12 - pit;

export function newGame(seeds = 4): MancalaState {
  const pits = Array(14).fill(seeds);
  pits[6] = 0;
  pits[13] = 0;
  return { pits, turn: 0, last: null };
}

export function legalMoves(s: MancalaState): number[] {
  if (isFinished(s.pits)) return [];
  return pitsOf(s.turn).filter((p) => s.pits[p]! > 0);
}

function isFinished(pits: number[]) {
  return pitsOf(0).every((p) => pits[p] === 0) || pitsOf(1).every((p) => pits[p] === 0);
}

export function play(s: MancalaState, pit: number): MancalaState {
  if (!pitsOf(s.turn).includes(pit) || s.pits[pit]! === 0) throw new Error('illegal pit');
  const pits = s.pits.slice();
  let seeds = pits[pit]!;
  pits[pit] = 0;
  let i = pit;
  const skip = STORE[s.turn === 0 ? 1 : 0];
  while (seeds > 0) {
    i = (i + 1) % 14;
    if (i === skip) continue;
    pits[i]!++;
    seeds--;
  }
  let turn: Side = s.turn === 0 ? 1 : 0;
  if (i === STORE[s.turn]) turn = s.turn; // extra turn
  else if (pitsOf(s.turn).includes(i) && pits[i] === 1 && pits[opposite(i)]! > 0) {
    pits[STORE[s.turn]] = pits[STORE[s.turn]]! + pits[opposite(i)]! + 1;
    pits[opposite(i)] = 0;
    pits[i] = 0;
  }
  if (isFinished(pits)) {
    for (const side of [0, 1] as const) for (const p of pitsOf(side)) {
      pits[STORE[side]] = pits[STORE[side]]! + pits[p]!;
      pits[p] = 0;
    }
  }
  return { pits, turn, last: i };
}

export function result(s: MancalaState): MancalaResult {
  if (!isFinished(s.pits)) return { kind: 'ongoing' };
  const score: [number, number] = [s.pits[6]!, s.pits[13]!];
  if (score[0] === score[1]) return { kind: 'draw', score };
  return { kind: 'win', winner: score[0] > score[1] ? 0 : 1, score };
}
