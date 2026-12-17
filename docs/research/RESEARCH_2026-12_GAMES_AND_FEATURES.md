# Research — more games and features (draft v0.2)

- Date: 2026-12-17/18
- Requested by: project owner ("check around for adding more games, and other relevant features and functions … view the popular repositories or Hugging Face profiles", study and research use only)
- Author: AI coding agent (draft-first mode, DEC-003)
- Status: AWAITING_EVALUATION. Every rights decision below is PENDING the owner

## 1. Question and constraints

What else should the hub offer, and which outside data or engines could help, without breaking the project rules?

- Original or traditional games only. No recreations of named commercial games and no trademarked names.
- Every asset, data set or engine needs a licence that allows redistribution and offline caching.
- Must work offline and inside the strict CSP and COOP/COEP setup.
- No accounts, network play, analytics or ads.
- Dependencies are explained and pinned.

## 2. Sources reviewed

| Source | What it is | Used? | Why |
|---|---|---|---|
| [proyecto26/awesome-jsgames](https://github.com/proyecto26/awesome-jsgames), [leereilly/games](https://github.com/leereilly/games), [js13kGames](https://github.com/topics/js13kgames) | Curated lists of open-source browser games | Ideas only | Licences vary per game and many are recreations of commercial titles. We took genres, not code or art |
| [Hugging Face `Lichess/chess-puzzles`](https://huggingface.co/datasets/Lichess/chess-puzzles) | About 6.16 M rated tactics puzzles (FEN, UCI moves, rating, themes) | **Yes**: 240 puzzles | CC0-1.0. FEN is the position before the opponent's move; the solution starts at `moves[1]` |
| [database.lichess.org](https://database.lichess.org/) | Same puzzle database plus game dumps | Licence cross-check | States CC0 for the puzzle database |
| [Hugging Face `Lichess/chess-openings`](https://huggingface.co/datasets/Lichess/chess-openings), [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) | About 3,800 named opening lines (ECO, name, PGN) | **Yes**: opening names | CC0-1.0. Small; turned into a position index so transpositions are named too |
| npm [`stockfish@19.0.2`](https://www.npmjs.com/package/stockfish) ([nmrugg/stockfish.js](https://github.com/nmrugg/stockfish.js), upstream [official-stockfish/Stockfish](https://github.com/official-stockfish/Stockfish)) | Stockfish compiled to WebAssembly | **Yes, optional**: Expert level | GPL-3.0, compatible with our GPL-3.0-or-later. The lite single-threaded build is about 1.8 MB and needs no SharedArrayBuffer. Fetched by script with integrity pins, never committed. See `docs/games/COMPONENT_STOCKFISH.md` |
| [Hugging Face `cstr/stockfish-js-wasm`](https://huggingface.co/cstr/stockfish-js-wasm) | A repackaged Stockfish 18 WASM (about 7.3 MB) | No | Older and larger than the npm build. The npm package has registry integrity, so supply-chain checks are simpler |
| [lichess-org/stockfish.wasm](https://github.com/lichess-org/stockfish.wasm) | Lichess's threaded WASM build | No | Needs SharedArrayBuffer and threads. More complexity than the Expert level needs today |
| [Hugging Face `InterwebAlchemy/kn1ght-bullet`](https://huggingface.co/InterwebAlchemy/kn1ght-bullet) | Small GPT-2-style chess move model for transformers.js (5.7 MB quantised ONNX) | No | CC-BY-4.0 is usable, but the card says it is not a chess engine and it plays weakly. It would add transformers.js and onnxruntime-web (large, needs `wasm-unsafe-eval` in the shell) for little benefit |
| [Hugging Face `lazy-guy12/chess-llama`](https://huggingface.co/lazy-guy12/chess-llama) | Llama-style chess model | No | No licence shown on the model page; 92 MB or more |
| [Hugging Face blog: ML in web games](https://huggingface.co/blog/ml-web-games), [transformers.js docs](https://huggingface.co/docs/transformers.js/index) | In-browser model inference | Not now | Possible later for an "explain this move" or hint feature. It would need a model with a clear licence, local model files (no Hub fetches at run time), and an ADR for the CSP change |
| Hugging Face sudoku datasets (for example `sapientinc/sudoku-extreme`, `imone/sudoku-hard-v2`, `Ritvik19/Sudoku-Dataset`, `MathMindsAGI/sudoku_v0`) | Puzzle collections, mostly for ML training | No | Licences were missing or unclear on the cards. Generating puzzles locally is simple, needs no data, and makes every puzzle provably unique |

## 3. What was built

| Item | Kind | Notes |
|---|---|---|
| Four in a Row | Game | 7×6 connection game; negamax computer opponent; hint |
| Five in a Row | Game | 15×15 freestyle; pattern-scoring opponent; hint |
| Mancala | Game | Kalah 6×4 rules; alpha-beta opponent that understands extra turns; hint |
| Number Place | Puzzle | Local generator with uniqueness check; notes, digit pad, hints, mistakes counter |
| Slide Puzzle | Puzzle | 15-puzzle; solvable shuffles; move counter |
| Chess Puzzles | Puzzle | 240 CC0 puzzles in four rating bands; puzzle of the day; hint; show solution; alternative mates accepted |
| Chess: opening names | Feature | Shows "Opening: ECO · Name" for the current position (3,865 positions, loaded lazily, 64 KB gzipped) |
| Chess: hint | Feature | Highlights a suggested move and shows it in notation |
| Chess: Expert (Stockfish) | Feature | Optional engine level, offered only when the operator has fetched the engine; can be made available offline; falls back to the built-in AI on any error |
| Local results | Feature | Played, wins, losses, draws and streaks per game on each game page, plus a table and "Clear statistics" in Settings. Stored only in IndexedDB |
| Install app | Feature | Header button when the browser offers installation (`beforeinstallprompt`, Chromium). Safari users use Share → Add to Dock / Home Screen |
| Shared board | Refactor | Any board size; pluggable levels, engines and hints; a single-player puzzle base class; focus tracking fixed for Tab and screen readers |

Names avoid trademarks: "Four in a Row", not "Connect Four"; "Number Place", not "Sudoku"; "Reversi", not "Othello".

## 4. Security notes (details in `docs/quality/THREAT_MODEL.md`, T23–T27)

- **Engine trust.** The engine runs as a same-origin worker, which is weaker isolation than the PS1 emulator's opaque sandbox. Mitigations:
  - it is optional;
  - the tarball and each file are pinned by hash;
  - `/engines/` has its own CSP with only `'wasm-unsafe-eval'` and `connect-src 'self'`;
  - engine input and output are validated, and every move is checked for legality.

  Moving the engine into an opaque-origin sandbox is listed as a follow-up.
- **Data.** Puzzle and opening data are fetched only at build time by a script and committed as reviewed JSON. Puzzles are replayed for legality, both in the script and in unit tests. Text is rendered with `textContent` or React escaping.
- **Found during testing.** Static hosts often answer missing files with the app page (200, text/html). That made the engine look present when it was not. Engine detection now requires a JavaScript content type, and a browser test covers the no-engine case.

## 5. Candidates for later (not built)

- More traditional games:
  - Nine Men's Morris;
  - Dots and Boxes;
  - Hex;
  - Go 9×9 (needs scoring rules work);
  - Backgammon (needs dice and doubling rules);
  - Minesweeper-style and Nonogram puzzles (generic names only);
  - Solitaire card games such as Klondike and FreeCell (generic rules; original card art needed).
- Chess:
  - a PGN export of the current game;
  - a move-list "analysis" view using the optional engine;
  - a larger puzzle pack downloaded as an optional offline package, like the engine.
- Platform:
  - favourites (FR-013);
  - a combined "Today" page (daily puzzle, Number Place, recent games);
  - per-game achievements kept on the device.
- AI:
  - an in-browser explanation or hint model only after an ADR. It needs a clearly licensed model, local files and a CSP review.

## 6. Owner decisions needed

1. Rights decisions for GAME_005–GAME_010 and the Stockfish component (all PENDING).
2. GPL source offer for the Stockfish WASM before any public deployment: is linking upstream enough, or should the exact source be mirrored?
3. Whether to keep the Expert level optional (the current choice) or fetch the engine in every build.
