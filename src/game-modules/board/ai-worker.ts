/// <reference lib="webworker" />
// One worker for all board-game opponents, so searches never block the page. Inputs are validated shapes;
// the worker only computes a move and has no access to storage or the network beyond the app's CSP.
import { chooseMove as chessMove } from '../chess/ai';
import { chooseMove as checkersMove } from '../checkers/ai';
import { chooseMove as reversiMove } from '../reversi/ai';
import { chooseMove as fourMove } from '../four-in-a-row/ai';
import { chooseMove as fiveMove } from '../five-in-a-row/ai';
import { chooseMove as mancalaMove } from '../mancala/ai';
import type { ChessState } from '../chess/rules';
import type { CheckersState } from '../checkers/rules';
import type { ReversiState } from '../reversi/rules';
import type { FourState } from '../four-in-a-row/rules';
import type { FiveState } from '../five-in-a-row/rules';
import type { MancalaState } from '../mancala/rules';

type L = 1 | 2 | 3;
export type AiRequest =
  | { id: number; game: 'chess'; level: L; state: ChessState }
  | { id: number; game: 'checkers'; level: L; state: CheckersState }
  | { id: number; game: 'reversi'; level: L; state: ReversiState }
  | { id: number; game: 'four-in-a-row'; level: L; state: FourState }
  | { id: number; game: 'five-in-a-row'; level: L; state: FiveState }
  | { id: number; game: 'mancala'; level: L; state: MancalaState };

const SIZES: Record<AiRequest['game'], [string, number]> = {
  chess: ['board', 64],
  checkers: ['board', 64],
  reversi: ['board', 64],
  'four-in-a-row': ['board', 42],
  'five-in-a-row': ['board', 225],
  mancala: ['pits', 14],
};

function valid(req: AiRequest | undefined): req is AiRequest {
  if (!req || !Number.isInteger(req.id) || typeof req.game !== 'string' || !(req.game in SIZES) || !req.state) return false;
  const [field, length] = SIZES[req.game];
  const arr = (req.state as unknown as Record<string, unknown>)[field];
  return Array.isArray(arr) && arr.length === length;
}

function compute(req: AiRequest, level: L): unknown {
  switch (req.game) {
    case 'chess': return chessMove(req.state, level);
    case 'checkers': return checkersMove(req.state, level);
    case 'reversi': return reversiMove(req.state, level);
    case 'four-in-a-row': return fourMove(req.state, level);
    case 'five-in-a-row': return fiveMove(req.state, level);
    case 'mancala': return mancalaMove(req.state, level);
  }
}

self.onmessage = (e: MessageEvent<AiRequest>) => {
  const req = e.data;
  if (!valid(req)) {
    self.postMessage({ id: (req as { id?: number } | undefined)?.id ?? -1, move: null, error: 'bad request' });
    return;
  }
  const level: L = req.level === 1 || req.level === 3 ? req.level : 2;
  try {
    self.postMessage({ id: req.id, move: compute(req, level) });
  } catch (err) {
    self.postMessage({ id: req.id, move: null, error: err instanceof Error ? err.message : String(err) });
  }
};
