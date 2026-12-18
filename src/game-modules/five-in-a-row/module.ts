import type { GameModuleFactory } from '../../game-runtime/contracts/types';
import { assertManifest } from '../../domain/games/manifest';
import manifestJson from './manifest.json';
import { BoardGameModule, type Outcome } from '../board/BoardGameModule';
import type { Cell } from '../board/BoardView';
import { SIZE, newGame, play, result, type FiveState } from './rules';

export const manifest = assertManifest(manifestJson);
const COLS = 'ABCDEFGHJKLMNOP'; // traditional board lettering skips I
const name = (i: number) => `${COLS[i % SIZE]}${SIZE - Math.floor(i / SIZE)}`;

export function validateFiveState(v: unknown): FiveState {
  const s = v as FiveState;
  const ok = s && Array.isArray(s.board) && s.board.length === SIZE * SIZE && s.board.every((x) => x === 0 || x === 1 || x === 2) &&
    (s.turn === 1 || s.turn === 2) && (s.last === null || (Number.isInteger(s.last) && s.last >= 0 && s.last < SIZE * SIZE));
  if (!ok) throw new Error('invalid five-in-a-row state');
  return s;
}

export class FiveInARow extends BoardGameModule<FiveState> {
  protected readonly gameId = manifest.id;
  protected readonly aiGame = 'five-in-a-row' as const;
  protected readonly boardLabel = 'Five in a Row board, 15 by 15';
  protected override readonly supportsHint = true;
  private hintSquare: number | null = null;

  protected override boardOptions() {
    return { rows: SIZE, cols: SIZE, className: 'board--five' };
  }
  protected newState() {
    return newGame();
  }
  protected validateState(v: unknown) {
    return validateFiveState(v);
  }
  protected turnIndex(): 0 | 1 {
    return this.state.turn === 1 ? 0 : 1;
  }
  protected outcome(): Outcome {
    const r = result(this.state);
    if (r.kind === 'ongoing') return null;
    return { winner: r.kind === 'win' ? (r.winner === 1 ? 0 : 1) : null };
  }

  protected cells(): Cell[] {
    const r = result(this.state);
    const line = r.kind === 'win' ? r.line : [];
    return this.state.board.map((v, i) => {
      const classes = ['five-cell'];
      if (v) classes.push(v === 1 ? 'disc--black' : 'disc--white');
      if (i === this.state.last) classes.push('is-last');
      if (line.includes(i)) classes.push('is-win');
      if (i === this.hintSquare) classes.push('is-hint');
      return { text: v ? '●' : '', label: `${name(i)}, ${v === 1 ? 'black' : v === 2 ? 'white' : 'empty'}`, classes };
    });
  }

  protected statusText(): string {
    const r = result(this.state);
    if (r.kind === 'win') return `${r.winner === 1 ? 'Black' : 'White'} wins with five in a row!`;
    if (r.kind === 'draw') return 'Draw — the board is full.';
    if (this.mode === 'computer') return this.state.turn === 1 ? 'Your move (Black)' : 'Computer (White)';
    return `${this.state.turn === 1 ? 'Black' : 'White'} to move`;
  }

  protected onSquare(i: number) {
    if (this.state.board[i] === 0) this.place(i);
  }

  private place(i: number) {
    const who = this.state.turn === 1 ? 'Black' : 'White';
    this.hintSquare = null;
    this.commit(play(this.state, i), `${who} ${name(i)}`);
  }

  protected override showHint(move: unknown) {
    if (typeof move === 'number' && this.state.board[move] === 0) {
      this.hintSquare = move;
      this.render();
    }
  }

  protected applyAiMove(move: unknown) {
    if (typeof move === 'number' && move >= 0 && move < SIZE * SIZE && this.state.board[move] === 0) this.place(move);
  }
}

export const fiveInARow: GameModuleFactory = { manifest, create: () => new FiveInARow() };
