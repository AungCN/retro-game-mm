// Optional Stockfish 19 lite (single-threaded WebAssembly, GPL-3.0) as the Chess "Expert" level.
// Fetched at build time by scripts/fetch-engines.mjs (not committed); offered only when its files are published.
// Runs in a dedicated classic Worker whose script is served with the narrow /engines/ CSP; we speak UCI over postMessage.

export const ENGINE_URL = '/engines/stockfish/stockfish-19-lite-single.js';

export async function engineAvailable(): Promise<boolean> {
  try {
    const res = await fetch(ENGINE_URL, { method: 'HEAD', cache: 'no-cache' });
    // Static hosts often answer unknown paths with the app page (200, text/html): require a real script.
    return res.ok && /javascript/i.test(res.headers.get('content-type') ?? '');
  } catch {
    return false;
  }
}

const BESTMOVE = /^bestmove ([a-h][1-8][a-h][1-8][qrbn]?|\(none\))/;

export class StockfishClient {
  private worker: Worker | null = null;
  private listeners = new Set<(line: string) => void>();
  private failers = new Set<(err: Error) => void>();
  private ready: Promise<void> | null = null;
  /** Searches run one at a time: overlapping `position`/`go` commands would let two callers take the same bestmove. */
  private queue: Promise<unknown> = Promise.resolve();

  private ensure(): Promise<void> {
    if (this.ready) return this.ready;
    this.worker = new Worker(ENGINE_URL);
    this.worker.onmessage = (e: MessageEvent) => {
      if (typeof e.data !== 'string' || e.data.length > 2000) return; // engine output is short UCI text lines
      for (const l of [...this.listeners]) l(e.data);
    };
    // Load failure (missing file, CSP, MIME) or a crash: fail pending waits now instead of after their timeouts.
    this.worker.onerror = (e: Event) => {
      e.preventDefault?.();
      this.fail(new Error('engine failed to load or crashed'));
    };
    this.ready = (async () => {
      this.send('uci');
      await this.waitFor((l) => l === 'uciok', 20_000);
      this.send('setoption name UCI_AnalyseMode value false');
      this.send('isready');
      await this.waitFor((l) => l === 'readyok', 20_000);
    })().catch((err) => {
      this.destroy();
      throw err;
    });
    return this.ready;
  }

  private send(cmd: string) {
    this.worker?.postMessage(cmd);
  }

  private fail(err: Error) {
    for (const f of [...this.failers]) f(err);
    this.destroy();
  }

  private waitFor(pred: (line: string) => boolean, ms: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const done = () => {
        clearTimeout(timer);
        this.listeners.delete(on);
        this.failers.delete(onFail);
      };
      const timer = setTimeout(() => {
        done();
        reject(new Error('engine timed out'));
      }, ms);
      const on = (line: string) => {
        if (!pred(line)) return;
        done();
        resolve(line);
      };
      const onFail = (err: Error) => {
        done();
        reject(err);
      };
      this.listeners.add(on);
      this.failers.add(onFail);
    });
  }

  /** Best move in UCI notation for a full FEN, or null if the position has none. */
  bestMove(fen: string, movetimeMs = 1000): Promise<string | null> {
    if (!/^[1-8pnbrqkPNBRQK/]+ [wb] (?:[KQkq]{1,4}|-) (?:[a-h][36]|-) \d+ \d+$/.test(fen)) return Promise.reject(new Error('bad FEN'));
    const run = this.queue.then(() => this.search(fen, movetimeMs));
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async search(fen: string, movetimeMs: number): Promise<string | null> {
    await this.ensure();
    this.send('ucinewgame');
    this.send(`position fen ${fen}`);
    this.send(`go movetime ${Math.max(100, Math.min(5000, Math.round(movetimeMs)))}`);
    const line = await this.waitFor((l) => BESTMOVE.test(l), movetimeMs + 15_000);
    const m = BESTMOVE.exec(line)![1]!;
    return m === '(none)' ? null : m;
  }

  destroy() {
    this.listeners.clear();
    this.failers.clear();
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
  }
}
