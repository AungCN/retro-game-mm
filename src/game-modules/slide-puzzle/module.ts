import type { GameModuleFactory } from '../../game-runtime/contracts/types';
import { assertManifest } from '../../domain/games/manifest';
import manifestJson from './manifest.json';
import { SoloBoardModule } from '../board/SoloBoardModule';
import type { Cell } from '../board/BoardView';
import { canMove, isSolvable, isSolved, move, shuffled, type SlideState } from './rules';

export const manifest = assertManifest(manifestJson);

export function validateSlideState(v: unknown): SlideState {
  const s = v as SlideState;
  const ok = s && (s.size === 3 || s.size === 4) && Array.isArray(s.tiles) && s.tiles.length === s.size * s.size &&
    [...s.tiles].sort((a, b) => a - b).every((t, i) => t === i) && Number.isInteger(s.moves) && s.moves >= 0 && isSolvable(s.size, s.tiles);
  if (!ok) throw new Error('invalid slide state');
  return s;
}

export class SlidePuzzle extends SoloBoardModule<SlideState> {
  protected readonly gameId = manifest.id;
  protected readonly boardLabel = 'Slide puzzle: move tiles into the gap to put them in order';
  private size: 3 | 4 = 4;

  protected boardOptions() {
    return { rows: 4, cols: 4, className: 'board--slide' };
  }
  protected newState() {
    return shuffled(4);
  }
  protected validateState(v: unknown) {
    const s = validateSlideState(v);
    if (s.size !== 4) throw new Error('board size changed'); // the 4×4 grid is fixed in this version
    return s;
  }
  protected solved() {
    return isSolved(this.state);
  }

  protected buildControls() {
    this.toolbar.append(this.button('Shuffle', () => this.startNew(shuffled(this.size))));
  }

  protected cells(): Cell[] {
    return this.state.tiles.map((t, i) => {
      const classes = ['slide-tile'];
      if (t === 0) classes.push('is-gap');
      else if (canMove(this.state, i)) classes.push('is-movable');
      if (t !== 0 && t === i + 1) classes.push('is-home');
      return { text: t ? String(t) : '', label: t ? `Tile ${t}${canMove(this.state, i) ? ', can slide' : ''}` : 'Gap', classes };
    });
  }

  protected statusText() {
    return this.solved() ? `Solved in ${this.state.moves} moves!` : `${this.state.moves} moves. Select a tile next to the gap to slide it.`;
  }

  protected onSquare(i: number) {
    if (canMove(this.state, i)) {
      this.state = move(this.state, i);
      this.changed();
    }
  }
}

export const slidePuzzle: GameModuleFactory = { manifest, create: () => new SlidePuzzle() };
