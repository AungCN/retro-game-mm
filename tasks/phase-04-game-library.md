# Phase 04 — Game Catalogue and Library Expansion

- Status: AWAITING_EVALUATION
- Dependencies: Phase 03 accepted

## Objective

Make the catalogue extensible and add a small set of additional games without coupling game-specific logic to the platform shell.

## Scope
- Finalize game registry and manifest validation.
- Add catalogue category/search/filter behavior approved for MVP.
- Add game detail metadata and controls display.
- Add a limited number of additional rights-cleared modules.
- Add per-game lifecycle, asset, input, and regression tests.
- Document game addition/release workflow.

## Excluded
- Public game uploads
- Marketplace or remote plugin execution
- Multiplayer, accounts, cloud sync, and social features

## Work steps
1. Review first-game lessons and contract changes.
2. Approve manifest/catalogue design.
3. Implement registration and metadata validation.
4. Add each new game as a separately scoped spec/task.
5. Test that games do not leak state/resources into one another.
6. Review catalogue usability and performance.

## Acceptance criteria
- [ ] New games can be registered without changing unrelated game modules.
- [ ] Invalid manifests are rejected safely.
- [ ] Search/filter behavior matches approved requirements.
- [ ] Each game has a complete specification and rights record.
- [ ] Game switch/exit does not leak timers, audio, listeners, or state.
- [ ] Regression suite passes.
- [ ] Human reviewer accepts the library behavior.

## AI report (draft v0.1, DEC-003)
- Summary:
  - Catalogue registry of bundled manifests only.
  - Manifests validated three ways: JSON Schema at build time (`npm run validate:manifests`), a runtime structural check (`assertManifest`), and unit tests that keep the two consistent.
  - Catalogue cards show the offline/unsupported state.
- Evidence: unit "every catalogue manifest passes the JSON Schema and the runtime check"; "runtime check rejects what the schema rejects".
- Update (2026-11-22, owner request "add more games like chess"):
  - Added Chess, Checkers (English draughts) and Reversi. Each has original rule implementations, a computer opponent at three levels (in a Web Worker), local two-player mode, undo, autosave/resume with validated restore, and an accessible keyboard/touch board (ARIA grid).
  - Library search and genre filter (FR-012) implemented.
  - Specs: `docs/games/GAME_002_CHESS.md`, `GAME_003_CHECKERS.md`, `GAME_004_REVERSI.md`.
  - Evidence:
    - unit tests: chess perft on five standard positions, rule edge cases, AI mate-in-one, checkers and reversi rules, save validation;
    - e2e: search/filter, chess mouse and keyboard play with computer reply, undo, keyboard pause, resume after reload, checkers and reversi replies, two-player mode.
  - Fixed: the host input service was cancelling arrow/Enter/Space page-wide, so toolbar buttons could not be pressed from the keyboard.
- Update (2026-12-18, draft v0.2, owner request "check around for adding more games, and other relevant features"):
  - Research: `docs/research/RESEARCH_2026-12_GAMES_AND_FEATURES.md`. It covers popular game lists, Hugging Face datasets and models, and engines, with licences and the reasons each was used or rejected.
  - New games: Four in a Row, Five in a Row, Mancala, Number Place, Slide Puzzle, and Chess Puzzles (240 CC0 Lichess puzzles, puzzle of the day). Specs `GAME_005`–`GAME_010`; register `docs/games/REGISTER.md`.
  - Chess: opening names (CC0 Lichess chess-openings), Hint, and an optional "Expert (Stockfish)" level. The engine is fetched by script with integrity pins, gets its own CSP, can be made available offline, and falls back to the built-in AI. Component record `docs/games/COMPONENT_STOCKFISH.md`.
  - Platform: local results (per game page and in Settings, with Clear), an Install app button, a board that supports any size, and a shared base class for single-player puzzles.
  - Fixed while testing:
    - board focus tracking (keys acted on the wrong cell after Tab or screen-reader focus);
    - the engine looked present when a host's SPA fallback answered with HTML;
    - the service worker ignored HEAD requests for installed packages, which hid the engine offline;
    - an older open tab could block the IndexedDB upgrade.
  - Threat model: T23–T27 and residual risk R-G (the engine worker is same-origin).
  - Evidence (2026-12-18, Chrome 159.0.8154.112, macOS 26.6, M4; an earlier draft of this line said Chrome 158, which was wrong):
    - `npm run typecheck`: pass;
    - `npx vitest run`: 133/133;
    - `npx playwright test`: 15 passed, 1 skipped (the no-engine test is skipped when the engine is fetched; it was also run once with the engine moved away and passed).
  - Not checked: Safari and Firefox; real touch devices; how strong the computer opponents are against people.
- Update (2026-12-18, owner request "keep the Expert level optional and link upstream source … check the security, CVE, patches and updates"):
  - DEC-005 recorded as decided in chat. The Stockfish source links are pinned to exact commits in `NOTICE.txt`, the Chess page and the About page, with a test that keeps them in step.
  - Security review: `docs/quality/SECURITY_REVIEW_2026-12-18.md`.
    - No known vulnerabilities apply.
    - Dev tools updated under a 7-day cooldown (Vite 8.4.2, Vitest 5.1.2, Playwright 1.66.0, types).
    - `.npmrc` disables install scripts.
    - Engine client: fails fast on worker errors and serializes searches.
    - Offline-package URLs: validation hardened against encoded dot segments.
    - Owner actions listed: update Node, Chrome, macOS and Safari; turn on Dependabot alerts; protect `main`.
  - Evidence: `npm run typecheck` pass; `npx vitest run` 140/140; `npx playwright test` 15 passed, 1 skipped (conditional); `npm audit` 0; `npm audit signatures` all verified.
  - Follow-up (2026-12-18, owner: "do the things that are related to the security like node"):
    - Node updated 26.6.0 → 26.15.1 (Homebrew);
    - Dependabot alerts turned on;
    - `main` protected.
    - All checks were re-run on Node 26.15.1. One unexplained Comet Courier e2e failure was not reproduced in 18 further runs; details are in the security review §5.
- Not done:
  - favourites (FR-013, Could);
  - computer strength tuning against human players;
  - per-game playtests.

## Human evaluation — owner only
- Reviewer:
- Review date:
- Owner decision: PENDING
- Comments:
- Phase accepted: NO
- Next phase authorized: NO
