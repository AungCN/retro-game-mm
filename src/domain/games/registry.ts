import { assertManifest, type GameManifest } from './manifest';
import cometManifest from '../../game-modules/comet-courier/manifest.json';
import chessManifest from '../../game-modules/chess/manifest.json';
import checkersManifest from '../../game-modules/checkers/manifest.json';
import reversiManifest from '../../game-modules/reversi/manifest.json';
import fourManifest from '../../game-modules/four-in-a-row/manifest.json';
import fiveManifest from '../../game-modules/five-in-a-row/manifest.json';
import mancalaManifest from '../../game-modules/mancala/manifest.json';
import numberPlaceManifest from '../../game-modules/number-place/manifest.json';
import slideManifest from '../../game-modules/slide-puzzle/manifest.json';
import chessPuzzlesManifest from '../../game-modules/chess-puzzles/manifest.json';
import ps1Manifest from '../../game-modules/ps1-player/manifest.json';

/** Catalogue registry. Bundled manifests only — no remote catalogue or code (SYSTEM_OVERVIEW constraints). */
export const CATALOGUE: readonly GameManifest[] = Object.freeze(
  [
    cometManifest, chessManifest, checkersManifest, reversiManifest, fourManifest, fiveManifest, mancalaManifest,
    numberPlaceManifest, slideManifest, chessPuzzlesManifest, ps1Manifest,
  ].map((m) => assertManifest(m)),
);

export function findGame(id: string): GameManifest | undefined {
  return CATALOGUE.find((g) => g.id === id);
}

export const isByor = (m: GameManifest) => m.offline.contentSource === 'user-supplied';
