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
  private ready: Promise<void> | null = null;

  private ensure(): Promise<void> {
    if (this.ready) return this.ready;
    this.worker = new Worker(ENGINE_URL);
    this.worker.onmessage = (e: MessageEvent) => {
      if (typeof e.data !== 'string' || e.data.length > 2000) return; // engine output is short UCI text lines
      for (const l of this.listeners) l(e.data);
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

  private waitFor(pred: (line: string) => boolean, ms: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.listeners.delete(on);
        reject(new Error('engine timed out'));
      }, ms);
      const on = (line: string) => {
        if (!pred(line)) return;
        clearTimeout(timer);
        this.listeners.delete(on);
        resolve(line);
      };
      this.listeners.add(on);
    });
  }

  /** Best move in UCI notation for a full FEN, or null if the position has none. */
  async bestMove(fen: string, movetimeMs = 1000): Promise<string | null> {
    if (!/^[1-8pnbrqkPNBRQK/]+ [wb] (?:[KQkq]{1,4}|-) (?:[a-h][36]|-) \d+ \d+$/.test(fen)) throw new Error('bad FEN');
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
    this.worker?.terminate();
    this.worker = null;
    this.ready = null;
  }
}
