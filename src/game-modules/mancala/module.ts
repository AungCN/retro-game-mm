import type { GameModuleFactory } from '../../game-runtime/contracts/types';
import { assertManifest } from '../../domain/games/manifest';
import manifestJson from './manifest.json';
import { BoardGameModule, type Outcome } from '../board/BoardGameModule';
import type { Cell } from '../board/BoardView';
import { STORE, legalMoves, newGame, play, result, type MancalaState } from './rules';

export const manifest = assertManifest(manifestJson);

// Display grid 2 × 8. Top row: [computer store][pits 12..7][—]; bottom row: [—][pits 0..5][your store].
const LAYOUT: (number | null)[] = [13, 12, 11, 10, 9, 8, 7, null, null, 0, 1, 2, 3, 4, 5, 6];

export function validateMancalaState(v: unknown): MancalaState {
  const s = v as MancalaState;
  const ok = s && Array.isArray(s.pits) && s.pits.length === 14 && s.pits.every((n) => Number.isInteger(n) && n >= 0 && n <= 48) &&
    s.pits.reduce((a, b) => a + b, 0) === 48 && (s.turn === 0 || s.turn === 1) && (s.last === null || (Number.isInteger(s.last) && s.last >= 0 && s.last < 14));
  if (!ok) throw new Error('invalid mancala state');
  return s;
}

export class Mancala extends BoardGameModule<MancalaState> {
  protected readonly gameId = manifest.id;
  protected readonly aiGame = 'mancala' as const;
  protected readonly boardLabel = 'Mancala board: your pits along the bottom, your store on the right';
  protected override readonly supportsHint = true;
  private hintSquare: number | null = null;

  protected override boardOptions() {
    return { rows: 2, cols: 8, className: 'board--mancala' };
  }
  protected newState() {
    return newGame();
  }
  protected validateState(v: unknown) {
    return validateMancalaState(v);
  }
  protected turnIndex(): 0 | 1 {
    return this.state.turn;
  }
  protected outcome(): Outcome {
    const r = result(this.state);
    if (r.kind === 'ongoing') return null;
    return { winner: r.kind === 'win' ? r.winner : null };
  }

  private owner(pit: number) {
    return this.mode === 'computer' ? (pit <= 6 ? 'your' : "computer's") : pit <= 6 ? "South's" : "North's";
  }

  protected cells(): Cell[] {
    const legal = new Set(this.mode === 'two-player' || this.state.turn === 0 ? legalMoves(this.state) : []);
    return LAYOUT.map((pit) => {
      if (pit === null) return { text: '', label: 'empty space', classes: ['mancala-gap'] };
      const n = this.state.pits[pit]!;
      const isStore = pit === STORE[0] || pit === STORE[1];
      const classes = [isStore ? 'mancala-store' : 'mancala-pit'];
      if (legal.has(pit)) classes.push('is-target');
      if (pit === this.state.last) classes.push('is-last');
      if (pit === this.hintSquare) classes.push('is-hint');
      const what = isStore ? `${this.owner(pit)} store` : `${this.owner(pit)} pit ${pit <= 5 ? pit + 1 : 13 - pit}`;
      return { text: String(n), label: `${what}, ${n} seed${n === 1 ? '' : 's'}${legal.has(pit) ? ', can sow' : ''}`, classes };
    });
  }

  protected statusText(): string {
    const r = result(this.state);
    const score = `Stores ${this.state.pits[6]} – ${this.state.pits[13]}.`;
    const [a, b] = this.mode === 'computer' ? ['You', 'The computer'] : ['South', 'North'];
    if (r.kind === 'win') return `${r.winner === 0 ? a : b} win${r.winner === 0 && a === 'You' ? '' : 's'}! ${score}`;
    if (r.kind === 'draw') return `Draw. ${score}`;
    const who = this.mode === 'computer' ? (this.state.turn === 0 ? 'Your move: pick a pit on the bottom row' : 'Computer') : `${this.state.turn === 0 ? 'South' : 'North'} to move`;
    return `${who}. ${score}`;
  }

  protected onSquare(i: number) {
    const pit = LAYOUT[i];
    if (pit !== null && pit !== undefined && legalMoves(this.state).includes(pit)) this.sow(pit);
  }

  private sow(pit: number) {
    const who = this.mode === 'computer' ? (this.state.turn === 0 ? 'You' : 'Computer') : this.state.turn === 0 ? 'South' : 'North';
    const next = play(this.state, pit);
    const again = next.turn === this.state.turn && result(next).kind === 'ongoing';
    this.hintSquare = null;
    this.commit(next, `${who}: pit ${pit <= 5 ? pit + 1 : 13 - pit}${again ? ' (extra turn)' : ''}`);
  }

  protected override showHint(move: unknown) {
    if (typeof move === 'number') {
      this.hintSquare = move;
      this.render();
    }
  }

  protected applyAiMove(move: unknown) {
    if (typeof move === 'number' && legalMoves(this.state).includes(move)) this.sow(move);
  }
}

export const mancala: GameModuleFactory = { manifest, create: () => new Mancala() };
