import type { GameModuleFactory } from '../../game-runtime/contracts/types';
import { assertManifest } from '../../domain/games/manifest';
import manifestJson from './manifest.json';
import { SoloBoardModule } from '../board/SoloBoardModule';
import type { Cell } from '../board/BoardView';
import { colOf, conflicts, generate, isSolved, rowOf, type Difficulty, type Grid } from './rules';

export const manifest = assertManifest(manifestJson);

export interface NumberPlaceState {
  difficulty: Difficulty;
  givens: Grid;
  values: Grid;
  notes: number[]; // bitmask per cell, bit d = pencil mark d
  solution: Grid;
  mistakes: number;
  hintsUsed: number;
}

const isGrid = (g: unknown) => Array.isArray(g) && g.length === 81 && g.every((d) => Number.isInteger(d) && d >= 0 && d <= 9);

export function validateNumberPlaceState(v: unknown): NumberPlaceState {
  const s = v as NumberPlaceState;
  const ok = s && ['easy', 'medium', 'hard'].includes(s.difficulty) && isGrid(s.givens) && isGrid(s.values) && isGrid(s.solution) &&
    Array.isArray(s.notes) && s.notes.length === 81 && s.notes.every((n) => Number.isInteger(n) && n >= 0 && n < 1024) &&
    s.solution.every((d) => d > 0) && s.givens.every((d, i) => d === 0 || (d === s.solution[i] && s.values[i] === d)) &&
    Number.isInteger(s.mistakes) && Number.isInteger(s.hintsUsed);
  if (!ok) throw new Error('invalid number place state');
  return s;
}

export function newNumberPlace(difficulty: Difficulty, random: () => number = Math.random): NumberPlaceState {
  const { puzzle, solution } = generate(difficulty, random);
  return { difficulty, givens: puzzle, values: puzzle.slice(), notes: Array(81).fill(0), solution, mistakes: 0, hintsUsed: 0 };
}

export class NumberPlace extends SoloBoardModule<NumberPlaceState> {
  protected readonly gameId = manifest.id;
  protected readonly boardLabel = 'Number Place grid, 9 by 9';
  private notesMode = false;
  private notesBtn!: HTMLButtonElement;
  private difficulty!: HTMLSelectElement;

  protected boardOptions() {
    return { rows: 9, cols: 9, className: 'board--numbers' };
  }
  protected newState() {
    return newNumberPlace('easy');
  }
  protected validateState(v: unknown) {
    return validateNumberPlaceState(v);
  }
  protected solved() {
    return isSolved(this.state.values, this.state.solution);
  }

  protected buildControls() {
    const wrap = document.createElement('label');
    wrap.textContent = 'Difficulty ';
    this.difficulty = document.createElement('select');
    for (const [v, t] of [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]) this.difficulty.append(Object.assign(document.createElement('option'), { value: v, textContent: t }));
    wrap.appendChild(this.difficulty);
    this.notesBtn = this.button('Notes: off', () => {
      this.notesMode = !this.notesMode;
      this.render();
    }, 'Toggle pencil marks');
    this.toolbar.append(
      this.button('New puzzle', () => this.startNew(newNumberPlace(this.difficulty.value as Difficulty))),
      wrap,
      this.notesBtn,
      this.button('Hint', () => this.hint(), 'Fill the selected cell (or the first empty one)'),
      this.button('Erase', () => this.input(this.view.focusedIndex, 0)),
    );
    const pad = document.createElement('div');
    pad.className = 'digit-pad';
    pad.setAttribute('role', 'group');
    pad.setAttribute('aria-label', 'Digits');
    for (let d = 1; d <= 9; d++) pad.append(this.button(String(d), () => this.input(this.view.focusedIndex, d), `Enter ${d}`));
    this.panel.append(pad);
  }

  protected override renderPanel() {
    this.notesBtn.textContent = `Notes: ${this.notesMode ? 'on' : 'off'}`;
    this.notesBtn.setAttribute('aria-pressed', String(this.notesMode));
    this.difficulty.value = this.state.difficulty;
  }

  protected cells(): Cell[] {
    const focused = this.view?.focusedIndex ?? -1;
    const focusDigit = this.state.values[focused] ?? 0;
    return this.state.values.map((d, i) => {
      const classes = ['np-cell', `np-r${rowOf(i) % 3}`, `np-c${colOf(i) % 3}`];
      if (this.state.givens[i]) classes.push('is-given');
      if (d && conflicts(this.state.values, i)) classes.push('is-conflict');
      if (focusDigit && d === focusDigit) classes.push('is-same');
      const notes = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((n) => this.state.notes[i]! & (1 << n));
      const text = d ? String(d) : notes.join('');
      if (!d && notes.length) classes.push('has-notes');
      const label = `Row ${rowOf(i) + 1}, column ${colOf(i) + 1}, ${d ? `${d}${this.state.givens[i] ? ', given' : ''}` : notes.length ? `notes ${notes.join(' ')}` : 'empty'}`;
      return { text, label, classes };
    });
  }

  protected statusText() {
    const filled = this.state.values.filter((d) => d).length;
    if (this.solved()) return `Solved! ${this.state.mistakes} mistake${this.state.mistakes === 1 ? '' : 's'}, ${this.state.hintsUsed} hint${this.state.hintsUsed === 1 ? '' : 's'}.`;
    return `${filled}/81 filled. Type 1–9 (or use the digit buttons); 0 or Backspace erases. ${this.notesMode ? 'Notes mode.' : ''}`;
  }

  protected onSquare(_i: number) {
    this.render(); // selection highlight follows the focused cell
  }

  protected override onKey(key: string, i: number) {
    if (/^[1-9]$/.test(key)) {
      this.input(i, Number(key));
      return true;
    }
    if (key === '0' || key === 'Backspace' || key === 'Delete') {
      this.input(i, 0);
      return true;
    }
    if (key === 'n' || key === 'N') {
      this.notesMode = !this.notesMode;
      this.render();
      return true;
    }
    return false;
  }

  private input(i: number, d: number) {
    if (this.paused || this.solved() || this.state.givens[i]) return;
    const s = { ...this.state, values: this.state.values.slice(), notes: this.state.notes.slice() };
    if (this.notesMode && d) s.notes[i] = s.notes[i]! ^ (1 << d);
    else {
      s.values[i] = d;
      s.notes[i] = 0;
      if (d && d !== s.solution[i]) s.mistakes++;
    }
    this.state = s;
    this.changed();
  }

  private hint() {
    if (this.paused || this.solved()) return;
    let i = this.view.focusedIndex;
    if (this.state.values[i] === this.state.solution[i]) i = this.state.values.findIndex((d, j) => d !== this.state.solution[j]);
    if (i < 0) return;
    const s = { ...this.state, values: this.state.values.slice(), notes: this.state.notes.slice(), hintsUsed: this.state.hintsUsed + 1 };
    s.values[i] = s.solution[i]!;
    s.notes[i] = 0;
    this.state = s;
    this.changed();
  }
}

export const numberPlace: GameModuleFactory = { manifest, create: () => new NumberPlace() };
