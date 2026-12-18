import type { GameHostServices, GameModule } from '../../game-runtime/contracts/types';
import { BoardView, type BoardOptions, type Cell } from './BoardView';

export const SOLO_SAVE_SCHEMA = 1;

/**
 * Shared implementation of the game contract for single-player board puzzles (Number Place, Slide Puzzle,
 * Chess Puzzles): toolbar, accessible board, pause, autosave/restore with validation, and one stats record per solve.
 */
export abstract class SoloBoardModule<S> implements GameModule {
  protected services!: GameHostServices;
  protected view!: BoardView;
  protected state!: S;
  protected paused = true;
  private root: HTMLDivElement | null = null;
  protected toolbar!: HTMLDivElement;
  protected panel!: HTMLDivElement;
  private recorded = false;

  protected abstract readonly gameId: string;
  protected abstract readonly boardLabel: string;
  protected abstract boardOptions(): BoardOptions;
  protected abstract newState(): S;
  protected abstract validateState(v: unknown): S;
  protected abstract cells(): Cell[];
  protected abstract statusText(): string;
  protected abstract onSquare(i: number): void;
  protected abstract solved(): boolean;
  /** Adds game-specific controls to the toolbar and side panel. */
  protected abstract buildControls(): void;
  protected onKey(_key: string, _i: number): boolean {
    return false;
  }

  protected button(text: string, onClick: () => void, title?: string) {
    const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text });
    if (title) b.title = title;
    b.addEventListener('click', onClick);
    return b;
  }

  async load(container: HTMLElement, services: GameHostServices) {
    this.services = services;
    const root = document.createElement('div');
    root.className = 'board-host';
    this.toolbar = document.createElement('div');
    this.toolbar.className = 'board-tools';
    this.view = new BoardView(this.boardLabel, (i) => {
      if (!this.paused && !this.solved()) this.onSquare(i);
    }, { ...this.boardOptions(), onKey: (k, i) => (!this.paused && !this.solved() ? this.onKey(k, i) : false) });
    this.panel = document.createElement('div');
    this.panel.className = 'board-side';
    root.append(this.toolbar, this.view.root, this.panel);
    container.appendChild(root);
    this.root = root;
    this.buildControls();
    await this.restore();
    this.render();
  }

  /** Call after every state change. */
  protected changed() {
    this.render();
    void this.persist();
    if (this.solved() && !this.recorded) {
      this.recorded = true;
      void this.services.stats?.record(this.gameId, 'win').catch(() => undefined);
    }
  }

  protected render() {
    if (!this.root) return;
    this.view.update(this.cells(), (this.paused ? 'Paused. ' : '') + this.statusText(), this.paused);
    this.renderPanel();
  }
  protected renderPanel() {}

  protected startNew(state: S) {
    this.state = state;
    this.recorded = false;
    this.changed();
    this.view.focus();
  }

  async start() {
    this.paused = false;
    this.render();
    this.view.focus();
  }
  async pause() {
    this.paused = true;
    this.render();
    await this.persist();
  }
  async resume() {
    await this.start();
  }
  async save() {
    await this.persist();
  }
  protected async persist() {
    try {
      await this.services.storage.writeSave(this.gameId, { state: this.state }, SOLO_SAVE_SCHEMA);
    } catch {
      this.services.lifecycle.reportError({ kind: 'save', message: 'Could not save this puzzle (browser storage unavailable or full).', recoverable: true });
    }
  }
  async restore() {
    try {
      const saved = await this.services.storage.readSave<{ state: unknown }>(this.gameId);
      this.state = saved ? this.validateState(saved.state) : this.newState();
    } catch {
      this.state = this.newState();
    }
    this.recorded = this.solved();
  }
  async destroy() {
    this.root?.remove();
    this.root = null;
  }
}
