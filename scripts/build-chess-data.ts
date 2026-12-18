#!/usr/bin/env node
// Builds the bundled chess data from CC0 sources (run with Node ≥ 23, which runs TypeScript directly):
//   node scripts/build-chess-data.ts
// 1. Opening names — lichess-org/chess-openings (CC0-1.0): every line is replayed with our own rules and the final
//    position is mapped to "ECO|Name".
// 2. Puzzles — Lichess puzzle database (CC0) via the Hugging Face dataset Lichess/chess-puzzles and the public
//    datasets-server rows API. Each puzzle is replayed with our rules; only fully legal puzzles are kept.
// Output files are small and committed, so the app never fetches anything at runtime.
import { writeFileSync, mkdirSync } from 'node:fs';
import { applyMove, fromFen, fromSan, fromUci, toFen, type ChessState } from '../src/game-modules/chess/rules.ts';

const root = new URL('..', import.meta.url).pathname;
const OPENINGS_BASE = 'https://raw.githubusercontent.com/lichess-org/chess-openings/master/';
const ROWS_API = 'https://datasets-server.huggingface.co/rows?dataset=Lichess%2Fchess-puzzles&config=default&split=train';

async function getText(url: string): Promise<string> {
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(30_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      if (attempt === 3) throw new Error(`${url}: ${(err as Error).message}`);
      await new Promise((r) => setTimeout(r, 1500 * attempt));
    }
  }
  throw new Error('unreachable');
}

// ---------- openings ----------
const positionKey = (s: ChessState) => toFen(s, false);

async function buildOpenings() {
  const map: Record<string, [string, string, number]> = {}; // key → [eco, name, plies]
  let lines = 0;
  let skipped = 0;
  for (const vol of ['a', 'b', 'c', 'd', 'e']) {
    const tsv = await getText(`${OPENINGS_BASE}${vol}.tsv`);
    const rows = tsv.trim().split('\n');
    const header = rows.shift()!.split('\t');
    const [ie, iname, ipgn] = ['eco', 'name', 'pgn'].map((h) => header.indexOf(h));
    if (ie! < 0 || iname! < 0 || ipgn! < 0) throw new Error(`unexpected header in ${vol}.tsv: ${header.join(',')}`);
    for (const row of rows) {
      const cols = row.split('\t');
      const eco = cols[ie!]!;
      const name = cols[iname!]!;
      const sans = cols[ipgn!]!.split(/\s+/).filter((t) => t && !/^\d+\.+$/.test(t));
      let s = fromFen('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
      let ok = true;
      for (const san of sans) {
        const m = fromSan(s, san);
        if (!m) {
          ok = false;
          break;
        }
        s = applyMove(s, m, false);
      }
      lines++;
      if (!ok || !/^[A-E]\d\d$/.test(eco) || name.length > 120) {
        skipped++;
        continue;
      }
      const key = positionKey(s);
      const prev = map[key];
      if (!prev || sans.length < prev[2]) map[key] = [eco, name, sans.length];
    }
  }
  const out: Record<string, string> = {};
  for (const [k, [eco, name]] of Object.entries(map)) out[k] = `${eco}|${name}`;
  return { out, lines, skipped };
}

// ---------- puzzles ----------
interface Row {
  PuzzleId: string;
  FEN: string;
  Moves: string;
  Rating: number;
  RatingDeviation: number;
  Popularity: number;
  NbPlays: number;
  Themes: string[] | string;
}

export interface Puzzle {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: string[];
}

function validPuzzle(p: Puzzle): boolean {
  try {
    let s = fromFen(p.fen);
    for (const uci of p.moves) {
      const m = fromUci(s, uci);
      if (!m) return false;
      s = applyMove(s, m, false);
    }
    return p.moves.length >= 2 && p.moves.length % 2 === 0;
  } catch {
    return false;
  }
}

async function buildPuzzles(perBand = 60) {
  const bands: [number, number][] = [[0, 1200], [1200, 1600], [1600, 2000], [2000, 3500]];
  const picked = new Map<number, Puzzle[]>(bands.map((_, i) => [i, []]));
  const offsets = Array.from({ length: 40 }, (_, i) => 1000 + i * 150_000); // spread across the 6M rows
  let fetched = 0;
  for (const offset of offsets) {
    if ([...picked.values()].every((a) => a.length >= perBand)) break;
    const json = JSON.parse(await getText(`${ROWS_API}&offset=${offset}&length=100`)) as { rows: { row: Row }[] };
    for (const { row } of json.rows) {
      fetched++;
      const moves = row.Moves.trim().split(/\s+/);
      if (row.Popularity < 85 || row.NbPlays < 500 || row.RatingDeviation > 90 || moves.length < 2 || moves.length > 8) continue;
      if (!/^[A-Za-z0-9]{3,10}$/.test(row.PuzzleId)) continue;
      const band = bands.findIndex(([lo, hi]) => row.Rating >= lo && row.Rating < hi);
      const list = picked.get(band);
      if (!list || list.length >= perBand) continue;
      const themes = (Array.isArray(row.Themes) ? row.Themes : String(row.Themes).split(/\s+/)).filter((t) => /^[a-zA-Z0-9]+$/.test(t)).slice(0, 8);
      const p: Puzzle = { id: row.PuzzleId, fen: row.FEN, moves, rating: row.Rating, themes };
      if (validPuzzle(p)) list.push(p);
    }
  }
  const puzzles = [...picked.values()].flat().sort((a, b) => a.rating - b.rating);
  return { puzzles, fetched };
}

const retrieved = new Date().toISOString().slice(0, 10);
const openings = await buildOpenings();
mkdirSync(`${root}src/game-modules/chess/data`, { recursive: true });
writeFileSync(
  `${root}src/game-modules/chess/data/openings.json`,
  JSON.stringify({
    source: 'https://github.com/lichess-org/chess-openings',
    license: 'CC0-1.0',
    retrieved,
    note: 'Keys are FEN without move counters; values are "ECO|Name". Built by scripts/build-chess-data.ts.',
    positions: openings.out,
  }) + '\n',
);
console.log(`openings: ${Object.keys(openings.out).length} positions from ${openings.lines} lines (${openings.skipped} skipped)`);

const { puzzles, fetched } = await buildPuzzles();
mkdirSync(`${root}src/game-modules/chess-puzzles`, { recursive: true });
writeFileSync(
  `${root}src/game-modules/chess-puzzles/puzzles.json`,
  JSON.stringify({
    source: 'Lichess puzzle database (https://database.lichess.org/#puzzles) via https://huggingface.co/datasets/Lichess/chess-puzzles',
    license: 'CC0-1.0',
    retrieved,
    note: 'FEN is the position before the opponent move; moves[0] is the opponent move, the solution starts at moves[1]. Built by scripts/build-chess-data.ts.',
    puzzles,
  }) + '\n',
);
console.log(`puzzles: kept ${puzzles.length} of ${fetched} rows fetched`);
