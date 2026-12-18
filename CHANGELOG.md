# Changelog

All notable project changes should be recorded here. This file tracks the project, not dependency-generated release notes.

## Unreleased

- Security review 2026-12-18 (`docs/quality/SECURITY_REVIEW_2026-12-18.md`):
  - no applicable CVEs;
  - dev tools updated with a 7-day cooldown: Vite 8.4.2, Vitest 5.1.2, Playwright 1.66.0, types;
  - `.npmrc` (install scripts off, exact pins); Node ≥ 26.15.1 required;
  - Vite dev server `fs.strict: 'extended'`;
  - engine client: fail-fast and serialized searches;
  - offline-package URL validation hardened;
  - threat model T28–T29;
  - DEC-005: the Stockfish Expert level stays optional, with pinned upstream source links.
  - Follow-up, at the owner's request:
    - Node on the dev machine updated 26.6.0 → 26.15.1;
    - Dependabot alerts turned on;
    - `main` protected (PR required, no force-push or deletion, admins included);
    - Playwright keeps traces of failed tests.
- Draft v0.2 (branch `draft/v0.2-games-and-features`, DEC-003):
  - New games: Four in a Row, Five in a Row, Mancala, Number Place, Slide Puzzle, Chess Puzzles.
  - Chess: opening names, Hint, optional Stockfish Expert level.
  - Local results and statistics; Install app button.
  - Shared board supports any size; puzzle base class.
  - Research report; specs GAME_005–010; component record for Stockfish; game register.
  - Threat model T23–T27.
  - Fixed: board focus tracking, engine detection behind SPA fallbacks, service-worker HEAD requests for installed packages, IndexedDB upgrade blocked by an older tab.
  - Tests: 133 unit and 16 e2e (15 run, 1 conditional).
- Created the documentation-first project starter kit.
- Defined the browser-first, offline-capable, modular game-platform concept.
- Added human approval gates and phase-based AI workflow.
- Added proposed architecture, task briefs, review templates, and governance logs.
- No application source code or production dependency has been added.
- Board games: Chess, Checkers, Reversi (computer opponent in a worker, two-player mode, undo, autosave); library search/filter; keyboard fix for toolbar buttons; 101 unit and 9 e2e tests.
- Draft v0.1 (DEC-003 draft-first mode, branch `draft/v0.1-first-build`):
  - app shell, Comet Courier, the PS1 BYOR player in a two-layer sandbox;
  - offline service worker and emulator package; save backups;
  - security headers and CSP; threat model; GPL-3.0 LICENSE;
  - 77 unit tests and 5 e2e tests (Chrome).
- Phase 01 (accepted): manifest schema v1 with platform/adapter rules; ADR-0001/0002/0003 updates; contract v2; BYOR data model; Phase 04B roadmap; SPIKE-002 PS2 desk probe; SPIKE-001 interim Chrome results.
- SCR-001: aligned product docs with BYOR PS1 in MVP and experimental post-MVP PS2; reset pre-filled ADR-0002/0003 owner fields; added `docs/product/SCOPE_CHANGE_001_BYOR.md` and DEC-002.
