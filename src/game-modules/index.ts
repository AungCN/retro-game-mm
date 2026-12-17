// Native game module factories, keyed by manifest id. The PS1 player is created separately (it needs a disc).
import type { GameModuleFactory } from '../game-runtime/contracts/types';
import { cometCourier } from './comet-courier/module';
import { chess } from './chess/module';
import { checkers } from './checkers/module';
import { reversi } from './reversi/module';
import { fourInARow } from './four-in-a-row/module';
import { fiveInARow } from './five-in-a-row/module';
import { mancala } from './mancala/module';
import { numberPlace } from './number-place/module';
import { slidePuzzle } from './slide-puzzle/module';
import { chessPuzzles } from './chess-puzzles/module';

export const NATIVE_GAMES: Readonly<Record<string, GameModuleFactory>> = Object.freeze({
  [cometCourier.manifest.id]: cometCourier,
  [chess.manifest.id]: chess,
  [checkers.manifest.id]: checkers,
  [reversi.manifest.id]: reversi,
  [fourInARow.manifest.id]: fourInARow,
  [fiveInARow.manifest.id]: fiveInARow,
  [mancala.manifest.id]: mancala,
  [numberPlace.manifest.id]: numberPlace,
  [slidePuzzle.manifest.id]: slidePuzzle,
  [chessPuzzles.manifest.id]: chessPuzzles,
});
