import type { GameModuleFactory } from '../../game-runtime/contracts/types';
import { assertManifest } from '../../domain/games/manifest';
import manifestJson from './manifest.json';
import { BoardGameModule, type Outcome } from '../board/BoardGameModule';
import type { Cell } from '../board/BoardView';
import { COLS, ROWS, dropRow, legalColumns, newGame, play, result, type FourState } from './rules';

export const manifest = assertManifest(manifestJson);

export function validateFourState(v: unknown): FourState {
  const s = v as FourState;
  const ok = s && Array.isArray(s.board) && s.board.length === COLS * ROWS && s.board.every((x) => x === 0 || x === 1 || x === 2) &&
    (s.turn === 1 || s.turn === 2) && (s.last === null || (Number.isInteger(s.last) && s.last >= 0 && s.last < COLS * ROWS));
  if (!ok) throw new Error('invalid four-in-a-row state');
  return s;
}

const NAMES = { 1: 'red', 2: 'yellow' } as const;

export class FourInARow extends BoardGameModule<FourState> {
  protected readonly gameId = manifest.id;
  protected readonly aiGame = 'four-in-a-row' as const;
  protected readonly boardLabel = 'Four in a Row board: choose any cell in a column to drop a disc there';
  protected override readonly supportsHint = true;
  private hintCol: number | null = null;

  protected override boardOptions() {
    return { rows: ROWS, cols: COLS, className: 'board--four' };
  }
  protected newState() {
    return newGame();
  }
  protected validateState(v: unknown) {
    return validateFourState(v);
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
      const col = i % COLS;
      const classes = ['four-cell'];
      if (v) classes.push(`disc--${NAMES[v]}`);
      if (i === this.state.last) classes.push('is-last');
      if (line.includes(i)) classes.push('is-win');
      if (this.hintCol === col && i === dropRow(this.state.board, col) * COLS + col) classes.push('is-hint');
      const row = ROWS - Math.floor(i / COLS);
      return { text: v ? '●' : '', label: `Column ${col + 1}, row ${row}, ${v ? NAMES[v] : 'empty'}`, classes };
    });
  }

  protected statusText(): string {
    const r = result(this.state);
    if (r.kind === 'win') return `${r.winner === 1 ? 'Red' : 'Yellow'} wins with four in a row!`;
    if (r.kind === 'draw') return 'Draw — the board is full.';
    if (this.mode === 'computer') return this.state.turn === 1 ? 'Your move (Red): pick a column.' : 'Computer (Yellow)';
    return `${this.state.turn === 1 ? 'Red' : 'Yellow'} to move`;
  }

  protected onSquare(i: number) {
    const col = i % COLS;
    if (legalColumns(this.state).includes(col)) this.drop(col);
  }

  private drop(col: number) {
    const who = this.state.turn === 1 ? 'Red' : 'Yellow';
    this.hintCol = null;
    this.commit(play(this.state, col), `${who} → column ${col + 1}`);
  }

  protected override showHint(move: unknown) {
    if (typeof move === 'number') {
      this.hintCol = move;
      this.render();
    }
  }

  protected applyAiMove(move: unknown) {
    if (typeof move === 'number' && legalColumns(this.state).includes(move)) this.drop(move);
  }
}

export const fourInARow: GameModuleFactory = { manifest, create: () => new FourInARow() };
