# Third-Party Component Record — Stockfish chess engine (optional)

- Component: Stockfish 19, "lite" NNUE single-threaded WebAssembly build
- Used by: Chess (`chess`), "Expert (Stockfish)" level only. Every other level uses the original built-in search
- Status: OPTIONAL, not committed to the repository. An operator fetches it with `npm run fetch:engines`; when it is absent the Expert level and the engine section are simply not shown (tested)
- Added: 2026-12-17 (draft v0.2, DEC-003)

## Source and integrity

| Item | Value |
|---|---|
| Upstream engine | https://github.com/official-stockfish/Stockfish (GPL-3.0), tag [`sf_19`](https://github.com/official-stockfish/Stockfish/tree/sf_19) = `edb0d9db6731067ec50ce619ff372b463bc4dd5d` (released 2026-09-05) |
| WASM port | https://github.com/nmrugg/stockfish.js (npm package `stockfish`), commit [`6ab3d63f7fe06d609b113f1caff2eac039542843`](https://github.com/nmrugg/stockfish.js/tree/6ab3d63f7fe06d609b113f1caff2eac039542843) "Publish 19.0.2", which contains the full source tree and build scripts (`src/`, `build.js`, `scripts/`), `package.json` version 19.0.2, licence GPL-3.0 |
| Fetched as | `stockfish@19.0.2` tarball from registry.npmjs.org |
| Tarball integrity | `sha512-07S8KS41u7LbhlI3cgdl//zeJtBk9/ul3Q2FId9gWXNRXCoNn3D+iURp8DxYDEZtXhrx8lk6MeZR/jg46/eKIA==` |
| Files served | `stockfish-19-lite-single.js` (28 KB) and `.wasm` (1.8 MB), plus `COPYING-Stockfish.txt` and `NOTICE.txt` under `/engines/stockfish/` |
| Per-file pins | SHA-256 of the three upstream files pinned in `scripts/fetch-engines.mjs`; the script refuses any mismatch |

Review notes from 2026-12-17: the loader script contains no `eval` or `new Function`. It fetches the `.wasm` from its own directory. The only external URL in it is in a comment. The lite single-threaded build needs no SharedArrayBuffer and no extra isolation.

## How it runs

- A classic dedicated Worker created by `src/game-modules/chess/stockfish.ts`. It speaks UCI: `uci`, `isready`, `position fen …`, `go movetime N`. Searches run one at a time, and a worker load error or crash fails pending requests immediately (unit-tested with a fake worker).
- Files under `/engines/` get their own CSP: `default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`, plus the global COOP/COEP/CORP headers.
- Input is validated: the FEN matches a strict pattern and the think time is clamped to 100–5,000 ms.
- Output is validated: each line is capped at 2,000 characters, the `bestmove` must match a strict UCI pattern, and the move must be legal in our own rules. Otherwise the game falls back to the built-in Hard level. There are time-outs for start-up and each move.
- Offline: an explicit "Make Expert level available offline" button on the Chess page stores the files in an `engine-<version>` cache. The service worker serves them, including HEAD requests.

## Licence and distribution

- Licence: GNU GPL-3.0. Compatible with the repository licence (GPL-3.0-or-later).
- Obligations when the WASM is served to users (object-code distribution, GPL-3.0 §6):
  - Ship the licence text: done (`COPYING-Stockfish.txt`, linked from the Chess page).
  - Give clear directions to the Corresponding Source: done, by the owner's decision **DEC-005 (link upstream, 2026-12-18)**. `NOTICE.txt` next to the files lists the exact port commit, the upstream `sf_19` tag, and the npm tarball URL with its integrity. The Chess page and the About page link the same commit. `tests/unit/stockfish-client.test.ts` fails if the three ever differ.
  - Keep the source available: GPL-3.0 §6(d) leaves this with us even when a third party hosts it. Before any public deployment, check that the links still resolve. If upstream removes them, mirror the source.
- Optional engine: also DEC-005. It stays out of the repository and default builds; operators opt in with `npm run fetch:engines`.
- Project use is study and research only (owner statement, 2026-11-22).
- Trademark: "Stockfish" is used only to name the engine, as the GPL notice requires and for user clarity, not as product branding.

## Rights decision

- Rights reviewer:
- Rights decision: PENDING
