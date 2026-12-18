import type { GameHostServices, GameModule } from '../../game-runtime/contracts/types';
import { BoardView, type BoardOptions, type Cell } from './BoardView';
import type { AiRequest } from './ai-worker';

export type Mode = 'computer' | 'two-player';
export type Level = number;
export const SAVE_SCHEMA = 1;

interface Saved<S> {
  mode: Mode;
  level: Level;
  state: S;
  moves: string[];
}

/** Outcome from the first player's point of view (index 0 = the human in computer mode). */
export type Outcome = { winner: 0 | 1 | null } | null;

/**
 * Shared implementation of the game contract for turn-based two-player board games. Each game supplies its rules
 * glue: state creation, validation, rendering, square handling, whose turn it is, and how the game ended.
 */
export abstract class BoardGameModule<S> implements GameModule {
  protected services!: GameHostServices;
  protected view!: BoardView;
  protected state!: S;
  protected mode: Mode = 'computer';
  protected level: Level = 2;
  protected moves: string[] = [];
  protected paused = true;
  protected aiThinking = false;
  private history: { state: S; moves: string[] }[] = [];
  private worker: Worker | null = null;
  private aiRequest = 0;
  private pendingWorker = new Map<number, (move: unknown) => void>();
  private root: HTMLDivElement | null = null;
  private moveList!: HTMLOListElement;
  private modeSelect!: HTMLSelectElement;
  private levelSelect!: HTMLSelectElement;
  private hintBtn: HTMLButtonElement | null = null;
  private resultRecorded = false;
  protected extraPanel!: HTMLDivElement;

  protected abstract readonly gameId: string;
  protected abstract readonly aiGame: AiRequest['game'];
  protected abstract readonly boardLabel: string;
  protected abstract newState(): S;
  /** Throws if a restored state is not structurally valid. */
  protected abstract validateState(value: unknown): S;
  /** Index 0 = the player who moves first (the human in computer mode). */
  protected abstract turnIndex(): 0 | 1;
  protected abstract outcome(): Outcome;
  protected abstract cells(): Cell[];
  protected abstract statusText(): string;
  protected abstract onSquare(index: number): void;
  /** Applies a computer move (from the worker or another engine); implementations accept only legal moves. */
  protected abstract applyAiMove(move: unknown): void;
  /** Hook for automatic actions (e.g. passing); called after every change. */
  protected afterChange(): void {}
  protected boardOptions(): BoardOptions {
    return {};
  }
  protected levelOptions(): [string, string][] {
    return [['1', 'Easy'], ['2', 'Medium'], ['3', 'Hard']];
  }
  /** Highlights a suggested move; games that support hints override this and set supportsHint. */
  protected readonly supportsHint: boolean = false;
  protected showHint(_move: unknown): void {}
  /** Computes a move for the side to move. Override to use another engine for some levels. */
  protected computeMove(level: Level): Promise<unknown> {
    return this.askWorker(level);
  }

  protected isOver() {
    return this.outcome() !== null;
  }

  async load(container: HTMLElement, services: GameHostServices) {
    this.services = services;
    const root = document.createElement('div');
    root.className = 'board-host';
    const tools = document.createElement('div');
    tools.className = 'board-tools';
    const button = (text: string, onClick: () => void) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text });
      b.addEventListener('click', onClick);
      return b;
    };
    this.modeSelect = this.select('Opponent', [['computer', 'Computer'], ['two-player', 'Two players (same device)']], (v) => {
      this.mode = v as Mode;
      this.changed();
    });
    this.levelSelect = this.select('Level', this.levelOptions(), (v) => {
      this.level = Number(v);
      void this.persist();
    });
    tools.append(button('New game', () => this.reset()), button('Undo', () => this.undo()));
    if (this.supportsHint) {
      this.hintBtn = button('Hint', () => void this.hint());
      tools.append(this.hintBtn);
    }
    tools.append(this.modeSelect.parentElement!, this.levelSelect.parentElement!);
    this.view = new BoardView(this.boardLabel, (i) => {
      if (this.paused || this.aiThinking || this.isOver()) return;
      if (this.mode === 'computer' && this.turnIndex() === 1) return;
      this.onSquare(i);
    }, this.boardOptions());
    this.extraPanel = document.createElement('div');
    this.extraPanel.className = 'board-extra';
    this.view.root.prepend(this.extraPanel);
    const side = document.createElement('div');
    side.className = 'board-side';
    const h = document.createElement('h2');
    h.textContent = 'Moves';
    this.moveList = document.createElement('ol');
    this.moveList.className = 'move-list';
    side.append(h, this.moveList);
    root.append(tools, this.view.root, side);
    container.appendChild(root);
    this.root = root;
    this.worker = new Worker(new URL('./ai-worker.ts', import.meta.url), { type: 'module' });
    this.worker.onmessage = (e: MessageEvent<{ id: number; move: unknown; error?: string }>) => {
      const resolve = this.pendingWorker.get(e.data.id);
      this.pendingWorker.delete(e.data.id);
      resolve?.(e.data.error ? null : e.data.move);
    };
    await this.restore();
    this.render();
  }

  private select(label: string, options: [string, string][], onChange: (v: string) => void): HTMLSelectElement {
    const wrap = document.createElement('label');
    wrap.textContent = `${label} `;
    const sel = document.createElement('select');
    for (const [value, text] of options) sel.append(Object.assign(document.createElement('option'), { value, textContent: text }));
    sel.addEventListener('change', () => onChange(sel.value));
    wrap.appendChild(sel);
    return sel;
  }

  protected askWorker(level: Level): Promise<unknown> {
    if (!this.worker) return Promise.resolve(null);
    const id = ++this.aiRequest;
    return new Promise((resolve) => {
      this.pendingWorker.set(id, resolve);
      this.worker!.postMessage({ id, game: this.aiGame, level: Math.min(3, Math.max(1, level)), state: this.state } as AiRequest);
    });
  }

  /** Records a move: keeps undo history, updates the move list, saves, and lets the computer reply. */
  protected commit(next: S, notation: string) {
    this.history.push({ state: this.state, moves: this.moves });
    if (this.history.length > 400) this.history.shift();
    this.state = next;
    this.moves = [...this.moves, notation];
    this.changed();
  }

  protected changed() {
    this.afterChange();
    this.render();
    void this.persist();
    void this.recordResult();
    void this.maybeAskComputer();
  }

  private async recordResult() {
    const o = this.outcome();
    if (!o || this.resultRecorded || this.mode !== 'computer') return;
    this.resultRecorded = true;
    const result = o.winner === null ? 'draw' : o.winner === 0 ? 'win' : 'loss';
    await this.services.stats?.record(this.gameId, result).catch(() => undefined);
  }

  private generation = 0;
  private async maybeAskComputer() {
    if (this.paused || this.isOver() || this.mode !== 'computer' || this.turnIndex() !== 1 || this.aiThinking) return;
    this.aiThinking = true;
    const gen = ++this.generation;
    this.render();
    let move: unknown = null;
    try {
      move = await this.computeMove(this.level);
    } catch {
      move = null;
    }
    if (gen !== this.generation) return; // stale (new game, undo, pause, or mode change)
    this.aiThinking = false;
    if (move === null) this.services.lifecycle.reportError({ kind: 'runtime', message: 'The computer player had a problem; try again or start a new game.', recoverable: true });
    else if (!this.isOver()) this.applyAiMove(move);
    this.render();
  }

  private async hint() {
    if (this.paused || this.aiThinking || this.isOver()) return;
    if (this.mode === 'computer' && this.turnIndex() === 1) return;
    const gen = this.generation;
    this.hintBtn!.disabled = true;
    try {
      const move = await this.computeMove(Math.max(2, this.level));
      if (gen === this.generation && move !== null) this.showHint(move);
    } finally {
      this.hintBtn!.disabled = false;
    }
  }

  private invalidateComputer() {
    this.generation++;
    this.aiThinking = false;
  }

  protected render() {
    if (!this.root) return;
    const prefix = this.paused ? 'Paused. ' : this.aiThinking ? 'Computer is thinking… ' : '';
    this.view.update(this.cells(), prefix + this.statusText(), this.paused);
    this.modeSelect.value = this.mode;
    this.levelSelect.value = String(this.level);
    this.levelSelect.disabled = this.mode !== 'computer';
    const items = this.moves.map((m) => Object.assign(document.createElement('li'), { textContent: m }));
    this.moveList.replaceChildren(...items);
    this.moveList.scrollTop = this.moveList.scrollHeight;
  }

  /** Rebuilds the level menu (e.g. when an optional engine becomes available). */
  protected refreshLevels() {
    const keep = String(this.level);
    this.levelSelect.replaceChildren(...this.levelOptions().map(([value, text]) => Object.assign(document.createElement('option'), { value, textContent: text })));
    if (![...this.levelSelect.options].some((o) => o.value === keep)) this.level = 2;
    this.render();
  }

  protected reset() {
    this.invalidateComputer();
    this.history = [];
    this.resultRecorded = false;
    this.state = this.newState();
    this.moves = [];
    this.changed();
    this.view.focus();
  }

  private undo() {
    if (!this.history.length) return;
    this.invalidateComputer();
    let snap = this.history.pop()!;
    this.state = snap.state;
    this.moves = snap.moves;
    while (this.mode === 'computer' && this.turnIndex() === 1 && this.history.length) {
      snap = this.history.pop()!;
      this.state = snap.state;
      this.moves = snap.moves;
    }
    this.changed();
  }

  async start() {
    this.paused = false;
    this.changed();
    this.view.focus();
  }
  async pause() {
    this.paused = true;
    this.invalidateComputer(); // abandon any running search; it is re-requested on resume
    this.render();
    await this.persist();
  }
  async resume() {
    await this.start();
  }
  async save() {
    await this.persist();
  }

  private async persist() {
    try {
      const data: Saved<S> = { mode: this.mode, level: this.level, state: this.state, moves: this.moves.slice(-400) };
      await this.services.storage.writeSave(this.gameId, data, SAVE_SCHEMA);
    } catch {
      this.services.lifecycle.reportError({ kind: 'save', message: 'Could not save this game (browser storage unavailable or full).', recoverable: true });
    }
  }

  async restore() {
    this.state = this.newState();
    this.moves = [];
    try {
      const saved = await this.services.storage.readSave<Saved<unknown>>(this.gameId);
      if (!saved) return;
      this.state = this.validateState(saved.state);
      this.mode = saved.mode === 'two-player' ? 'two-player' : 'computer';
      const levels = this.levelOptions().map(([v]) => Number(v));
      this.level = levels.includes(Number(saved.level)) ? Number(saved.level) : 2;
      this.moves = Array.isArray(saved.moves) ? saved.moves.filter((m): m is string => typeof m === 'string').slice(-400) : [];
      this.resultRecorded = this.isOver(); // a finished game that was saved has already been counted
    } catch {
      this.state = this.newState(); // corrupted or incompatible save: start fresh rather than fail
      this.moves = [];
    }
  }

  async destroy() {
    this.invalidateComputer();
    this.worker?.terminate();
    this.worker = null;
    this.pendingWorker.clear();
    this.root?.remove();
    this.root = null;
  }
}
