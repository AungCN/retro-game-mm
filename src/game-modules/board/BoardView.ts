// Accessible board built from real buttons (ARIA grid pattern with a single roving tab stop). Any size: rows × cols.
// The root carries data-native-keys so the host's game-input service leaves arrow/Enter/Space to the board.

export interface Cell {
  text: string;
  label: string;
  classes?: string[];
}

export interface BoardOptions {
  rows?: number;
  cols?: number;
  /** Extra class on the grid (per-game styling). */
  className?: string;
  /** Optional key handler for keys the grid does not use itself (e.g. digits); return true if handled. */
  onKey?: (key: string, index: number) => boolean;
}

export class BoardView {
  readonly root: HTMLDivElement;
  readonly rows: number;
  readonly cols: number;
  private readonly grid: HTMLDivElement;
  private readonly cells: HTMLButtonElement[] = [];
  private readonly statusEl: HTMLParagraphElement;
  private focusIndex = 0;
  private disabled = false;

  constructor(label: string, private readonly onActivate: (index: number) => void, private readonly opts: BoardOptions = {}) {
    this.rows = opts.rows ?? 8;
    this.cols = opts.cols ?? 8;
    this.root = document.createElement('div');
    this.root.className = 'board-game';
    this.root.dataset.nativeKeys = 'true';
    this.grid = document.createElement('div');
    this.grid.className = ['board', opts.className ?? ''].join(' ').trim();
    this.grid.style.setProperty('--rows', String(this.rows));
    this.grid.style.setProperty('--cols', String(this.cols));
    this.grid.setAttribute('role', 'grid');
    this.grid.setAttribute('aria-label', label);
    for (let r = 0; r < this.rows; r++) {
      const row = document.createElement('div');
      row.setAttribute('role', 'row');
      row.className = 'board__row';
      for (let c = 0; c < this.cols; c++) {
        const i = r * this.cols + c;
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('role', 'gridcell');
        b.tabIndex = i === 0 ? 0 : -1;
        // Track focus however it arrives (Tab, screen reader, script), so typed keys act on the focused cell.
        b.addEventListener('focus', () => {
          if (this.focusIndex !== i) {
            this.focusIndex = i;
            this.syncTabStops();
          }
        });
        b.addEventListener('click', () => {
          this.focusIndex = i;
          this.syncTabStops();
          if (!this.disabled) this.onActivate(i);
        });
        row.appendChild(b);
        this.cells.push(b);
      }
      this.grid.appendChild(row);
    }
    this.grid.addEventListener('keydown', this.onKey);
    this.statusEl = document.createElement('p');
    this.statusEl.className = 'board-game__status';
    this.statusEl.setAttribute('role', 'status');
    this.root.append(this.statusEl, this.grid);
  }

  private onKey = (e: KeyboardEvent) => {
    const r = Math.floor(this.focusIndex / this.cols);
    const c = this.focusIndex % this.cols;
    const moves: Record<string, [number, number]> = {
      ArrowUp: [Math.max(0, r - 1), c],
      ArrowDown: [Math.min(this.rows - 1, r + 1), c],
      ArrowLeft: [r, Math.max(0, c - 1)],
      ArrowRight: [r, Math.min(this.cols - 1, c + 1)],
      Home: [r, 0],
      End: [r, this.cols - 1],
    };
    const next = moves[e.key];
    if (next) {
      e.preventDefault();
      this.focusIndex = next[0] * this.cols + next[1];
      this.syncTabStops();
      this.cells[this.focusIndex]!.focus();
      return;
    }
    if (!this.disabled && !e.altKey && !e.ctrlKey && !e.metaKey && this.opts.onKey?.(e.key, this.focusIndex)) e.preventDefault();
  };

  private syncTabStops() {
    this.cells.forEach((b, i) => (b.tabIndex = i === this.focusIndex ? 0 : -1));
  }

  private shade(i: number) {
    const r = Math.floor(i / this.cols);
    const c = i % this.cols;
    return (r + c) % 2 ? 'board__cell--dark' : 'board__cell--light';
  }

  update(cells: Cell[], status: string, disabled: boolean) {
    this.disabled = disabled;
    this.grid.setAttribute('aria-disabled', String(disabled));
    cells.forEach((cell, i) => {
      const b = this.cells[i];
      if (!b) return;
      if (b.textContent !== cell.text) b.textContent = cell.text;
      b.setAttribute('aria-label', cell.label);
      b.className = ['board__cell', this.shade(i), ...(cell.classes ?? [])].join(' ');
      b.setAttribute('aria-selected', String(cell.classes?.includes('is-selected') ?? false));
    });
    if (this.statusEl.textContent !== status) this.statusEl.textContent = status;
  }

  focus() {
    this.cells[this.focusIndex]?.focus();
  }

  get focusedIndex() {
    return this.focusIndex;
  }
}
