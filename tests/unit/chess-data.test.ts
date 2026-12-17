import { describe, expect, it } from 'vitest';
import { START_FEN, applyMove, fromFen, fromSan, fromUci, legalMoves, toFen, toUci } from '../../src/game-modules/chess/rules';
import openings from '../../src/game-modules/chess/data/openings.json';
import { PACK_INFO, PUZZLES, dailyIndex, isCorrect, positionAt, validatePuzzleState } from '../../src/game-modules/chess-puzzles/module';
import { engineCsp, headersFor, shellCsp, staticHostHeadersFile } from '../../config/security-headers';

describe('chess notation helpers', () => {
  it('round-trips FEN for the start position and after moves', () => {
    expect(toFen(fromFen(START_FEN))).toBe(START_FEN);
    let s = fromFen(START_FEN);
    for (const san of ['e4', 'c5', 'Nf3', 'd6']) s = applyMove(s, fromSan(s, san)!, false);
    const fen = toFen(s);
    expect(fen).toBe('rnbqkbnr/pp2pppp/3p4/2p5/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 0 3');
    expect(toFen(fromFen(fen))).toBe(fen);
  });

  it('parses UCI moves including promotion, and rejects illegal or malformed ones', () => {
    const s = fromFen(START_FEN);
    expect(toUci(fromUci(s, 'e2e4')!)).toBe('e2e4');
    expect(fromUci(s, 'e2e5')).toBeNull();
    expect(fromUci(s, 'zz99')).toBeNull();
    expect(fromUci(s, '')).toBeNull();
    const promo = fromFen('8/4P1k1/8/8/8/8/8/4K3 w - - 0 1');
    expect(fromUci(promo, 'e7e8q')?.promotion).toBe('Q');
    expect(fromUci(promo, 'e7e8n')?.promotion).toBe('N');
  });

  it('parses SAN with castling, captures, disambiguation and check marks', () => {
    let s = fromFen('r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1');
    expect(toUci(fromSan(s, 'O-O')!)).toBe('e1g1');
    expect(toUci(fromSan(s, 'O-O-O')!)).toBe('e1c1');
    s = fromFen('4k3/8/8/8/8/8/8/R4RK1 w - - 0 1');
    expect(toUci(fromSan(s, 'Rad1')!)).toBe('a1d1');
    expect(toUci(fromSan(s, 'Rfd1')!)).toBe('f1d1');
    s = fromFen('4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1');
    expect(toUci(fromSan(s, 'exd5')!)).toBe('e4d5');
    expect(fromSan(s, 'Qh5+')).toBeNull();
  });
});

describe('opening names (Lichess chess-openings, CC0)', () => {
  const data = openings as { license: string; positions: Record<string, string> };
  it('is licensed CC0 and well formed', () => {
    expect(data.license).toMatch(/CC0/);
    const entries = Object.entries(data.positions);
    expect(entries.length).toBeGreaterThan(3000);
    for (const [fen, v] of entries) {
      expect(fen.split(' ')).toHaveLength(4);
      expect(v).toMatch(/^[A-E]\d\d\|.{2,120}$/);
    }
  });
  it('names a well-known line', () => {
    let s = fromFen(START_FEN);
    for (const san of ['e4', 'c5']) s = applyMove(s, fromSan(s, san)!, false);
    expect(data.positions[toFen(s, false)]).toMatch(/^B20\|Sicilian Defense$/);
  });
});

describe('chess puzzle pack (Lichess puzzle database, CC0)', () => {
  it('records its licence and source', () => {
    expect(PACK_INFO.license).toBe('CC0-1.0');
    expect(PACK_INFO.source).toMatch(/Lichess/);
    expect(PUZZLES.length).toBeGreaterThanOrEqual(200);
    expect(new Set(PUZZLES.map((p) => p.id)).size).toBe(PUZZLES.length);
  });

  it('every puzzle line is legal from its starting position', () => {
    for (const p of PUZZLES) {
      expect(p.moves.length).toBeGreaterThanOrEqual(2);
      let s = fromFen(p.fen);
      for (const uci of p.moves) {
        const m = fromUci(s, uci);
        expect(m, `${p.id} ${uci}`).not.toBeNull();
        s = applyMove(s, m!, false);
      }
    }
  });

  it('accepts the expected move and rejects a wrong one', () => {
    const p = PUZZLES[0]!;
    const s = positionAt(p, 1);
    const right = fromUci(s, p.moves[1]!)!;
    expect(isCorrect(p, 1, right)).toBe(true);
    const wrong = legalMoves(s).find((m) => toUci(m) !== p.moves[1] && !isCorrect(p, 1, m));
    if (wrong) expect(isCorrect(p, 1, wrong)).toBe(false);
  });

  it('accepts an alternative move when it also checkmates', () => {
    // Back-rank position: the line says Rb8#, but Rc8# also mates and must count; Rc7 must not.
    const p = { id: 't', fen: '6k1/5ppp/8/p7/8/8/8/1RR3K1 b - - 0 1', moves: ['a5a4', 'b1b8'], rating: 1000, themes: [] };
    const s = positionAt(p, 1);
    expect(isCorrect(p, 1, fromUci(s, 'b1b8')!)).toBe(true);
    expect(isCorrect(p, 1, fromUci(s, 'c1c8')!)).toBe(true);
    expect(isCorrect(p, 1, fromUci(s, 'c1c7')!)).toBe(false);
  });

  it('picks a daily puzzle deterministically by date', () => {
    expect(dailyIndex(0)).toBe(0);
    expect(dailyIndex(86_400_000 * 3)).toBe(3 % PUZZLES.length);
    expect(dailyIndex(Date.UTC(2026, 11, 18))).toBe(dailyIndex(Date.UTC(2026, 11, 18, 23, 59)));
  });

  it('validates saved puzzle state', () => {
    const p = PUZZLES[0]!;
    const ok = { id: p.id, step: 1, mistakes: 0, revealed: false, daily: true, solvedIds: [] };
    expect(validatePuzzleState(ok).step).toBe(1);
    expect(validatePuzzleState({ ...ok, step: 2 }).step).toBe(Math.min(3, p.moves.length)); // resumes after the reply
    expect(() => validatePuzzleState({ ...ok, id: 'nope' })).toThrow();
    expect(() => validatePuzzleState({ ...ok, step: 0 })).toThrow();
    expect(() => validatePuzzleState({ ...ok, step: 99 })).toThrow();
    expect(() => validatePuzzleState({ ...ok, solvedIds: [1] })).toThrow();
    expect(() => validatePuzzleState(null)).toThrow();
  });
});

describe('engine CSP', () => {
  it('allows WebAssembly compilation but not eval for /engines/', () => {
    const csp = headersFor('/engines/stockfish/stockfish-19-lite-single.js', false, 'sha256-x')['Content-Security-Policy']!;
    expect(csp).toBe(engineCsp());
    expect(csp).toContain("'wasm-unsafe-eval'");
    expect(csp).not.toMatch(/'unsafe-eval'|'unsafe-inline'|blob:|https?:/);
    expect(csp).toContain("connect-src 'self'");
  });
  it('leaves the shell CSP strict and emits an /engines/* block for static hosts', () => {
    expect(shellCsp()).not.toContain('wasm-unsafe-eval');
    expect(staticHostHeadersFile('sha256-x')).toMatch(/\/engines\/\*\n\s+! Content-Security-Policy\n\s+Content-Security-Policy: default-src 'none'/);
  });
});
