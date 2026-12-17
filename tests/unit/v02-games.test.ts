import { describe, expect, it } from 'vitest';
import * as F from '../../src/game-modules/four-in-a-row/rules';
import { chooseMove as fourAi } from '../../src/game-modules/four-in-a-row/ai';
import * as G from '../../src/game-modules/five-in-a-row/rules';
import { chooseMove as fiveAi } from '../../src/game-modules/five-in-a-row/ai';
import * as M from '../../src/game-modules/mancala/rules';
import { chooseMove as mancalaAi } from '../../src/game-modules/mancala/ai';
import * as N from '../../src/game-modules/number-place/rules';
import * as S from '../../src/game-modules/slide-puzzle/rules';
import { validateFourState } from '../../src/game-modules/four-in-a-row/module';
import { validateFiveState } from '../../src/game-modules/five-in-a-row/module';
import { validateMancalaState } from '../../src/game-modules/mancala/module';
import { newNumberPlace, validateNumberPlaceState } from '../../src/game-modules/number-place/module';
import { validateSlideState } from '../../src/game-modules/slide-puzzle/module';
import { applyResult } from '../../src/platform/storage/stats';

/** Deterministic PRNG for reproducible tests. */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const drops = (cols: number[]) => cols.reduce((s, c) => F.play(s, c), F.newGame());

describe('Four in a Row', () => {
  it('detects horizontal, vertical and diagonal wins', () => {
    expect(F.result(drops([0, 0, 1, 1, 2, 2, 3]))).toMatchObject({ kind: 'win', winner: 1 });
    expect(F.result(drops([0, 1, 0, 1, 0, 1, 0]))).toMatchObject({ kind: 'win', winner: 1 });
    expect(F.result(drops([0, 1, 1, 2, 2, 3, 2, 3, 3, 6, 3]))).toMatchObject({ kind: 'win', winner: 1 });
    expect(F.WINDOWS).toHaveLength(69);
  });
  it('fills columns bottom-up and refuses a full column', () => {
    const s = drops([3, 3, 3, 3, 3, 3]);
    expect(F.legalColumns(s)).not.toContain(3);
    expect(() => F.play(s, 3)).toThrow();
  });
  it('computer takes a win and blocks a loss', () => {
    expect(fourAi(drops([0, 6, 1, 6, 2, 5]), 2)).toBe(3); // red to move: 0,1,2 → play 3
    expect(fourAi(drops([0, 6, 1, 6, 2]), 2)).toBe(3); // yellow to move must block 3
  });
});

describe('Five in a Row', () => {
  const place = (moves: number[]) => moves.reduce((s, i) => G.play(s, i), G.newGame());
  it('a line of five (or more) wins', () => {
    const s = place([0, 30, 1, 31, 2, 32, 3, 33, 4]);
    expect(G.result(s)).toMatchObject({ kind: 'win', winner: 1 });
  });
  it('computer completes its own four and blocks an open four', () => {
    const win = place([100, 0, 101, 2, 102, 4, 103, 220]); // black has 100-103; black to move
    expect([99, 104]).toContain(fiveAi(win, 2));
    const block = place([100, 0, 101, 2, 102, 4, 103]); // white to move must block
    expect([99, 104]).toContain(fiveAi(block, 3));
  });
});

describe('Mancala (Kalah)', () => {
  it('sows counter-clockwise, gives an extra turn for the store, and conserves seeds', () => {
    const s = M.play(M.newGame(), 2); // 4 seeds from pit 2 → pits 3,4,5 and store 6
    expect(s.pits.slice(0, 7)).toEqual([4, 4, 0, 5, 5, 5, 1]);
    expect(s.turn).toBe(0);
    expect(s.pits.reduce((a, b) => a + b, 0)).toBe(48);
  });
  it('skips the opponent store and captures from an own empty pit', () => {
    const pits = Array(14).fill(0);
    pits[5] = 10; // sows 6 (own store) 7..12, skips 13, then 0, 1, 2
    pits[10] = 3; // keeps the game going
    const s = M.play({ pits, turn: 0, last: null }, 5);
    expect(s.pits[13]).toBe(0); // opponent's store skipped
    // last seed lands in own empty pit 2; opposite pit 10 holds 4 → capture 4 + 1 into the store (1 + 5 = 6)
    expect(s.pits[6]).toBe(6);
    expect(s.pits[10]).toBe(0);
    const cap = Array(14).fill(0);
    cap[0] = 1; // lands in empty pit 1; opposite is pit 11
    cap[11] = 5;
    cap[9] = 2;
    const after = M.play({ pits: cap, turn: 0, last: null }, 0);
    expect(after.pits[6]).toBe(6);
    expect(after.pits[11]).toBe(0);
  });
  it('ends when a side is empty and sweeps remaining seeds to their owner', () => {
    const pits = Array(14).fill(0);
    pits[5] = 1;
    pits[8] = 3;
    pits[6] = 20;
    pits[13] = 24;
    const s = M.play({ pits, turn: 0, last: null }, 5);
    expect(M.result(s)).toEqual({ kind: 'win', winner: 1, score: [21, 27] });
  });
  it('random self-play always conserves 48 seeds and ends', () => {
    const rnd = seeded(7);
    let s = M.newGame();
    for (let n = 0; n < 500 && M.result(s).kind === 'ongoing'; n++) {
      const moves = M.legalMoves(s);
      s = M.play(s, moves[Math.floor(rnd() * moves.length)]!);
      expect(s.pits.reduce((a, b) => a + b, 0)).toBe(48);
    }
    expect(M.result(s).kind).not.toBe('ongoing');
  });
  it('computer returns a legal pit', () => {
    const s = M.play(M.newGame(), 0);
    expect(M.legalMoves(s)).toContain(mancalaAi(s, 3)!);
  });
});

describe('Number Place generator', () => {
  it.each(['easy', 'medium', 'hard'] as const)('%s puzzles have a unique solution that matches', (d) => {
    const { puzzle, solution } = N.generate(d, seeded(d.length * 11));
    expect(N.countSolutions(puzzle, 2)).toBe(1);
    expect(N.solve(puzzle)).toEqual(solution);
    expect(puzzle.every((v, i) => v === 0 || v === solution[i])).toBe(true);
    const clues = puzzle.filter(Boolean).length;
    expect(clues).toBeGreaterThanOrEqual(N.TARGET_CLUES[d] - 1);
    expect(clues).toBeLessThanOrEqual(N.TARGET_CLUES[d] + 12);
  });
  it('solutions are valid grids and conflicts are detected', () => {
    const { solution } = N.generate('easy', seeded(3));
    expect(solution.every((_, i) => !N.conflicts(solution, i))).toBe(true);
    const bad = solution.slice();
    bad[1] = bad[0]!;
    expect(N.conflicts(bad, 1)).toBe(true);
  });
});

describe('Slide Puzzle', () => {
  it('shuffles are always solvable and never already solved', () => {
    const rnd = seeded(42);
    for (let k = 0; k < 30; k++) {
      const s = S.shuffled(4, rnd);
      expect(S.isSolvable(4, s.tiles)).toBe(true);
      expect(S.isSolved(s)).toBe(false);
    }
  });
  it('detects unsolvable layouts (two tiles swapped)', () => {
    const tiles = S.solvedTiles(4);
    [tiles[0], tiles[1]] = [tiles[1]!, tiles[0]!];
    expect(S.isSolvable(4, tiles)).toBe(false);
    expect(() => validateSlideState({ size: 4, tiles, moves: 0 })).toThrow();
  });
  it('only tiles next to the gap move', () => {
    const s: S.SlideState = { size: 4, tiles: S.solvedTiles(4), moves: 0 };
    expect(S.canMove(s, 14)).toBe(true);
    expect(S.canMove(s, 0)).toBe(false);
    expect(S.isSolved(S.move(S.move(s, 14), 15))).toBe(true);
  });
});

describe('saved-state validation and stats', () => {
  it('rejects tampered saves', () => {
    expect(() => validateFourState({ ...F.newGame(), board: Array(42).fill(3) })).toThrow();
    expect(() => validateFiveState({ ...G.newGame(), turn: 3 })).toThrow();
    expect(() => validateMancalaState({ ...M.newGame(), pits: Array(14).fill(10) })).toThrow(); // 140 seeds
    const np = newNumberPlace('easy', seeded(1));
    expect(validateNumberPlaceState(JSON.parse(JSON.stringify(np)))).toBeTruthy();
    const given = np.givens.findIndex((d) => d > 0);
    expect(() => validateNumberPlaceState({ ...np, values: np.values.map((d, i) => (i === given ? (d % 9) + 1 : d)) })).toThrow();
  });
  it('counts wins, losses, draws and streaks', () => {
    let s = applyResult(undefined, 'chess', 'win');
    s = applyResult(s, 'chess', 'win');
    expect(s).toMatchObject({ played: 2, wins: 2, streak: 2, bestStreak: 2 });
    s = applyResult(s, 'chess', 'loss');
    s = applyResult(s, 'chess', 'draw');
    expect(s).toMatchObject({ played: 4, wins: 2, losses: 1, draws: 1, streak: 0, bestStreak: 2 });
  });
});
