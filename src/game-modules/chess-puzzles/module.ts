// Chess Puzzles: positions from the Lichess puzzle database (CC0), bundled as a small pack built by
// scripts/build-chess-data.ts. moves[0] is the opponent's move; the player's solution starts at moves[1].
import type { GameModuleFactory } from '../../game-runtime/contracts/types';
import { assertManifest } from '../../domain/games/manifest';
import manifestJson from './manifest.json';
import pack from './puzzles.json';
import { SoloBoardModule } from '../board/SoloBoardModule';
import type { Cell } from '../board/BoardView';
import { applyMove, fromFen, fromUci, inCheck, kingSquare, legalMoves, result, squareName, toUci, type ChessState, type Move, type PieceType } from '../chess/rules';

export const manifest = assertManifest(manifestJson);

export interface Puzzle {
  id: string;
  fen: string;
  moves: string[];
  rating: number;
  themes: string[];
}
export const PUZZLES: readonly Puzzle[] = (pack as { puzzles: Puzzle[] }).puzzles;
export const PACK_INFO = { source: (pack as { source: string }).source, license: (pack as { license: string }).license };

export interface PuzzleState {
  id: string;
  step: number; // moves applied so far (1 after the opponent's opening move)
  mistakes: number;
  revealed: boolean;
  daily: boolean;
  solvedIds: string[];
}

const GLYPH: Record<PieceType, string> = { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' };
const BANDS: Record<string, [number, number]> = { all: [0, 9999], easy: [0, 1200], medium: [1200, 1600], hard: [1600, 2000], expert: [2000, 9999] };

export const dailyIndex = (now = Date.now()) => Math.floor(now / 86_400_000) % PUZZLES.length;
export const findPuzzle = (id: string) => PUZZLES.find((p) => p.id === id);

/** Position after `step` moves of the puzzle line. */
export function positionAt(p: Puzzle, step: number): ChessState {
  let s = fromFen(p.fen);
  for (const uci of p.moves.slice(0, step)) s = applyMove(s, fromUci(s, uci)!, false);
  return s;
}

/** A player move is correct if it is the expected move, or any move that checkmates (as Lichess accepts). */
export function isCorrect(p: Puzzle, step: number, move: Move): boolean {
  const s = positionAt(p, step);
  if (toUci(move) === p.moves[step]) return true;
  return result(applyMove(s, move, false)).kind === 'checkmate';
}

export function validatePuzzleState(v: unknown): PuzzleState {
  const s = v as PuzzleState;
  const p = s && typeof s.id === 'string' ? findPuzzle(s.id) : undefined;
  const ok = p && Number.isInteger(s.step) && s.step >= 1 && s.step <= p.moves.length && Number.isInteger(s.mistakes) && s.mistakes >= 0 &&
    typeof s.revealed === 'boolean' && typeof s.daily === 'boolean' && Array.isArray(s.solvedIds) && s.solvedIds.every((x) => typeof x === 'string');
  if (!ok) throw new Error('invalid puzzle state');
  // Saved between the player's move and the scripted reply: resume with the reply already made.
  const step = s.step < p.moves.length && s.step % 2 === 0 ? s.step + 1 : s.step;
  return { ...s, step, solvedIds: s.solvedIds.slice(-1000) };
}

const fresh = (p: Puzzle, daily: boolean, solvedIds: string[]): PuzzleState => ({ id: p.id, step: 1, mistakes: 0, revealed: false, daily, solvedIds });

export class ChessPuzzles extends SoloBoardModule<PuzzleState> {
  protected readonly gameId = manifest.id;
  protected readonly boardLabel = 'Chess puzzle board';
  private selected: number | null = null;
  private hintSq: number | null = null;
  private feedback = '';
  private band!: HTMLSelectElement;
  private info!: HTMLParagraphElement;
  private replyTimer = 0;

  private get puzzle(): Puzzle {
    return findPuzzle(this.state.id)!;
  }
  private get position(): ChessState {
    return positionAt(this.puzzle, this.state.step);
  }
  private get flipped() {
    return fromFen(this.puzzle.fen).turn === 'w'; // the player is the side that answers the opponent's first move
  }
  private toSquare(i: number) {
    const r = Math.floor(i / 8);
    const c = i % 8;
    return this.flipped ? r * 8 + (7 - c) : (7 - r) * 8 + c;
  }

  protected boardOptions() {
    return { rows: 8, cols: 8 };
  }
  protected newState() {
    return fresh(PUZZLES[dailyIndex()]!, true, []);
  }
  protected validateState(v: unknown) {
    return validatePuzzleState(v);
  }
  protected solved() {
    return this.state.step >= this.puzzle.moves.length && !this.state.revealed;
  }
  private finished() {
    return this.state.step >= this.puzzle.moves.length;
  }

  protected buildControls() {
    const wrap = document.createElement('label');
    wrap.textContent = 'Rating ';
    this.band = document.createElement('select');
    for (const [v, t] of [['all', 'Any'], ['easy', 'Under 1200'], ['medium', '1200–1599'], ['hard', '1600–1999'], ['expert', '2000+']]) this.band.append(Object.assign(document.createElement('option'), { value: v, textContent: t }));
    wrap.appendChild(this.band);
    this.toolbar.append(
      this.button('Daily puzzle', () => this.load2(PUZZLES[dailyIndex()]!, true)),
      this.button('Next puzzle', () => this.next()),
      wrap,
      this.button('Hint', () => this.hint()),
      this.button('Show solution', () => this.reveal()),
    );
    this.info = document.createElement('p');
    this.info.className = 'meta';
    this.panel.append(this.info);
  }

  private load2(p: Puzzle, daily: boolean) {
    window.clearTimeout(this.replyTimer);
    this.selected = null;
    this.hintSq = null;
    this.feedback = '';
    this.startNew(fresh(p, daily, this.state.solvedIds));
  }

  private next() {
    const [lo, hi] = BANDS[this.band.value] ?? BANDS.all!;
    const pool = PUZZLES.filter((p) => p.rating >= lo && p.rating < hi && p.id !== this.state.id);
    const unsolved = pool.filter((p) => !this.state.solvedIds.includes(p.id));
    const from = unsolved.length ? unsolved : pool;
    if (from.length) this.load2(from[Math.floor(Math.random() * from.length)]!, false);
  }

  protected override renderPanel() {
    const p = this.puzzle;
    this.info.textContent = `${this.state.daily ? 'Daily puzzle · ' : ''}Puzzle ${p.id} · rating ${p.rating} · ${p.themes.slice(0, 4).join(', ')}. ` +
      `Solved so far: ${this.state.solvedIds.length}. From the Lichess puzzle database (CC0).`;
  }

  protected cells(): Cell[] {
    const s = this.position;
    const targets = this.selected === null ? [] : legalMoves(s).filter((m) => m.from === this.selected).map((m) => m.to);
    const lastUci = this.puzzle.moves[this.state.step - 1];
    const last = lastUci ? [lastUci.slice(0, 2), lastUci.slice(2, 4)] : [];
    const checkSq = inCheck(s) ? kingSquare(s.board, s.turn) : -1;
    return Array.from({ length: 64 }, (_, i) => {
      const sq = this.toSquare(i);
      const p = s.board[sq];
      const classes: string[] = [];
      if (p) classes.push(`piece--${p.c}`);
      if (sq === this.selected) classes.push('is-selected');
      if (targets.includes(sq)) classes.push(p ? 'is-capture' : 'is-target');
      if (last.includes(squareName(sq))) classes.push('is-last');
      if (sq === checkSq) classes.push('is-check');
      if (sq === this.hintSq) classes.push('is-hint');
      const desc = p ? `${p.c === 'w' ? 'white' : 'black'} ${({ K: 'king', Q: 'queen', R: 'rook', B: 'bishop', N: 'knight', P: 'pawn' } as const)[p.t]}` : 'empty';
      return { text: p ? GLYPH[p.t] + '\uFE0E' : '', label: `${squareName(sq)}, ${desc}${targets.includes(sq) ? ', can move here' : ''}`, classes };
    });
  }

  protected statusText() {
    const side = this.flipped ? 'Black' : 'White';
    if (this.finished()) return this.state.revealed ? 'Solution shown. Try the next puzzle!' : `Solved${this.state.mistakes ? ` (with ${this.state.mistakes} mistake${this.state.mistakes === 1 ? '' : 's'})` : ' — perfect'}!`;
    return `${this.feedback ? this.feedback + ' ' : ''}You play ${side}: find the best move.`;
  }

  protected onSquare(i: number) {
    if (this.finished() || this.replyTimer) return;
    const sq = this.toSquare(i);
    const s = this.position;
    if (this.selected !== null) {
      const options = legalMoves(s).filter((m) => m.from === this.selected && m.to === sq);
      if (options.length) {
        const wanted = this.puzzle.moves[this.state.step]!;
        const move = options.find((m) => toUci(m) === wanted) ?? options.find((m) => !m.promotion || m.promotion === 'Q')!;
        this.selected = null;
        this.tryMove(move);
        return;
      }
    }
    this.selected = s.board[sq]?.c === s.turn && this.selected !== sq ? sq : null;
    this.render();
  }

  private tryMove(move: Move) {
    if (!isCorrect(this.puzzle, this.state.step, move)) {
      this.state = { ...this.state, mistakes: this.state.mistakes + 1 };
      this.feedback = 'Not the best move — try again.';
      this.changed();
      return;
    }
    this.hintSq = null;
    const mated = result(applyMove(this.position, move, false)).kind === 'checkmate';
    const step = mated ? this.puzzle.moves.length : this.state.step + 1;
    this.feedback = 'Correct!';
    this.state = { ...this.state, step, solvedIds: step >= this.puzzle.moves.length ? [...new Set([...this.state.solvedIds, this.state.id])] : this.state.solvedIds };
    this.changed();
    if (step < this.puzzle.moves.length) {
      // The opponent replies after a short pause so the player can see what happened.
      this.replyTimer = window.setTimeout(() => {
        this.replyTimer = 0;
        this.state = { ...this.state, step: this.state.step + 1 };
        this.feedback = 'Your move again.';
        this.changed();
      }, 450);
    }
  }

  private hint() {
    if (this.finished() || this.paused) return;
    const next = this.puzzle.moves[this.state.step]!;
    this.hintSq = fromUci(this.position, next)?.from ?? null;
    this.feedback = 'Hint: move the highlighted piece.';
    this.render();
  }

  private reveal() {
    if (this.finished() || this.paused) return;
    window.clearTimeout(this.replyTimer);
    this.replyTimer = 0;
    this.state = { ...this.state, step: this.puzzle.moves.length, revealed: true };
    void this.services.stats?.record(this.gameId, 'loss').catch(() => undefined);
    this.changed();
  }

  override async destroy() {
    window.clearTimeout(this.replyTimer);
    await super.destroy();
  }
}

export const chessPuzzles: GameModuleFactory = { manifest, create: () => new ChessPuzzles() };
