import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { StockfishClient } from '../../src/game-modules/chess/stockfish';

/** A scripted stand-in for the engine worker: answers the UCI handshake and each `go` with a queued reply. */
class FakeWorker {
  static last: FakeWorker | null = null;
  onmessage: ((e: { data: unknown }) => void) | null = null;
  onerror: ((e: Event) => void) | null = null;
  sent: string[] = [];
  private queued: string[] = [];
  private waitingGo = 0;
  terminated = false;
  constructor(public url: string) {
    FakeWorker.last = this;
  }
  emit(data: unknown) {
    queueMicrotask(() => this.onmessage?.({ data }));
  }
  postMessage(cmd: string) {
    this.sent.push(cmd);
    if (cmd === 'uci') this.emit('uciok');
    if (cmd === 'isready') this.emit('readyok');
    if (cmd.startsWith('go ')) {
      const reply = this.queued.shift();
      if (reply) setTimeout(() => this.emit(reply), 5);
      else this.waitingGo++;
    }
  }
  /** Supplies the answer to the next (or an already pending) `go`. */
  reply(line: string) {
    if (this.waitingGo > 0) {
      this.waitingGo--;
      setTimeout(() => this.emit(line), 5);
    } else this.queued.push(line);
  }
  terminate() {
    this.terminated = true;
  }
}

const START = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const AFTER_E4 = 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';

beforeEach(() => {
  vi.stubGlobal('Worker', FakeWorker);
  FakeWorker.last = null;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('StockfishClient', () => {
  it('handshakes, sends a clamped search, and parses bestmove', async () => {
    const c = new StockfishClient();
    const p = c.bestMove(START, 99_999);
    await vi.waitFor(() => expect(FakeWorker.last).not.toBeNull());
    FakeWorker.last!.emit('info depth 10 score cp 30');
    FakeWorker.last!.reply('bestmove e2e4 ponder e7e5');
    await expect(p).resolves.toBe('e2e4');
    const w = FakeWorker.last!;
    expect(w.sent.slice(0, 3)).toEqual(['uci', 'setoption name UCI_AnalyseMode value false', 'isready']);
    expect(w.sent).toContain(`position fen ${START}`);
    expect(w.sent).toContain('go movetime 5000'); // clamped
    c.destroy();
    expect(w.terminated).toBe(true);
  });

  it('rejects malformed FEN before talking to the engine', async () => {
    const c = new StockfishClient();
    await expect(c.bestMove('rnbqkbnr/pppppppp; quit', 500)).rejects.toThrow('bad FEN');
    await expect(c.bestMove(`${START}\nposition startpos`, 500)).rejects.toThrow('bad FEN');
    expect(FakeWorker.last).toBeNull();
  });

  it('returns null when the engine has no move, and ignores oversized or non-text messages', async () => {
    const c = new StockfishClient();
    const p = c.bestMove(START, 200);
    await vi.waitFor(() => expect(FakeWorker.last).not.toBeNull());
    const w = FakeWorker.last!;
    w.emit({ not: 'text' });
    w.emit(`bestmove a1a2 ${'x'.repeat(3000)}`); // over the 2,000-char cap: dropped
    w.reply('bestmove (none)');
    await expect(p).resolves.toBeNull();
    c.destroy();
  });

  it('runs overlapping requests one at a time so each gets its own bestmove', async () => {
    const c = new StockfishClient();
    const first = c.bestMove(START, 200);
    const second = c.bestMove(AFTER_E4, 200);
    await vi.waitFor(() => expect(FakeWorker.last).not.toBeNull());
    const w = FakeWorker.last!;
    w.reply('bestmove e2e4');
    w.reply('bestmove e7e5');
    await expect(first).resolves.toBe('e2e4');
    await expect(second).resolves.toBe('e7e5');
    expect(w.sent.filter((m) => m.startsWith('position'))).toEqual([`position fen ${START}`, `position fen ${AFTER_E4}`]);
    c.destroy();
  });

  it('fails fast when the worker reports an error, then can start again', async () => {
    const c = new StockfishClient();
    const p = c.bestMove(START, 200);
    await vi.waitFor(() => expect(FakeWorker.last).not.toBeNull());
    const broken = FakeWorker.last!;
    broken.onerror?.(new Event('error'));
    await expect(p).rejects.toThrow('failed to load or crashed');
    expect(broken.terminated).toBe(true);

    const again = c.bestMove(START, 200);
    await vi.waitFor(() => expect(FakeWorker.last).not.toBe(broken));
    FakeWorker.last!.reply('bestmove d2d4');
    await expect(again).resolves.toBe('d2d4');
    c.destroy();
  });
});

describe('Stockfish source link (GPL-3.0 Corresponding Source, DEC-005)', () => {
  it('the page, About page and fetch script point at the same exact commit', () => {
    const commit = '6ab3d63f7fe06d609b113f1caff2eac039542843';
    for (const f of ['scripts/fetch-engines.mjs', 'src/pages/GameDetailPage.tsx', 'src/pages/AboutPage.tsx']) {
      expect(readFileSync(f, 'utf8'), f).toContain(`https://github.com/nmrugg/stockfish.js/tree/${commit}`);
    }
    expect(readFileSync('scripts/fetch-engines.mjs', 'utf8')).toContain('https://github.com/official-stockfish/Stockfish/tree/sf_19');
  });
});

describe('offline package manifest URLs', () => {
  it('accept only plain paths inside the package folder on this origin', async () => {
    const { isPackageUrl, ENGINE_PACKAGE } = await import('../../src/platform/offline/offline');
    const o = 'https://arcade.example';
    expect(isPackageUrl(ENGINE_PACKAGE, '/engines/stockfish/stockfish-19-lite-single.wasm', o)).toBe(true);
    for (const bad of [
      '/engines/../sw.js', '/engines/%2e%2e/sw.js', '/engines/%2E%2E/index.html', '/engines/.%2e/sw.js', '/engines/a%2f..%2fb',
      '/engines/x?y=1', '/engines/x#y', '/engines\\..\\sw.js', '//evil.example/engines/x', '/emulator/frame.html', 42, null,
      `/engines/${'a'.repeat(600)}`,
    ]) expect(isPackageUrl(ENGINE_PACKAGE, bad, o), String(bad)).toBe(false);
  });
});
