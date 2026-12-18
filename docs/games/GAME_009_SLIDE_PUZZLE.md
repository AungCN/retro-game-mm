# Game Specification — slide-puzzle Slide Puzzle

- Game ID: slide-puzzle
- Display title: Slide Puzzle
- Status: IN_DEVELOPMENT (draft v0.2, DEC-003)
- Spec owner: Project owner
- Related phase/task: Phase 04 (`tasks/phase-04-game-library.md`), v0.2 update

## 1. Game concept

The traditional 15-puzzle: fifteen numbered tiles and one gap in a 4×4 frame. Slide tiles into the gap until they read 1–15 in order. Puzzles are shuffled by random legal moves from the solved position, so every puzzle is solvable. A move counter is kept.

## 2. Player experience

- Genre: puzzle (sliding)
- Single-player / multiplayer: single-player
- Pause behavior: pause button or automatic on hidden tab / focus loss; the board is disabled while paused
- Restart behavior: Shuffle button

## 3. Controls

| Input type | Mapping | Required? |
|---|---|---|
| Mouse / touch | Click/tap a tile next to the gap | Yes |
| Keyboard | Arrow keys move the focus; Enter/Space slides the focused tile | Yes |
| Gamepad | Not supported | No |

The board is an ARIA grid of real buttons with one tab stop; every cell has a spoken label, and turn/result changes are announced through a status region.

## 4. Platform and viewport

- Orientation: any; the board scales to the viewport (side panel moves below on narrow screens)
- Audio: none
- Reduced motion: no animations

## 5. Save data

- Save supported: yes — tile order and move count
- Schema version: 1
- Save trigger: after every move and on pause/exit
- Restore behavior: validated (`validateSlideState`): a permutation of 0–15 that passes the solvability parity check; anything else starts a new puzzle
- Results: each solved puzzle is counted in the local statistics store

## 6. Offline requirements

- Offline supported: yes — part of the app bundle; no network requests

## 7. Technical implementation

- Renderer: shared DOM board (`board--slide`)
- Module: `src/game-modules/slide-puzzle/module.ts` (extends `SoloBoardModule`); rules `rules.ts`
- Dependencies: none
- Tests: only tiles next to the gap move, 30 seeded shuffles are solvable and unsolved, a swapped-tile layout is detected as unsolvable and rejected as a save (`tests/unit/v02-games.test.ts`); browser test (move count survives reload) in `tests/e2e/v02-games.spec.ts`

## 8. Rights and provenance

- Original developer/creator: this project (implementation written by the AI coding agent at the owner's request, 2026-12-17); the 15-puzzle dates from the 1870s and is in the public domain
- Code source and license: original; GPL-3.0-or-later (repository licence). No third-party code, engine, opening book or evaluation tables were copied
- Art/sprite/font sources: CSS shapes and Unicode text; no image assets
- Music/sound: none
- Name/trademark notes: "Slide Puzzle" is a generic description
- Permission for offline distribution / mobile packaging: yes (original implementation)
- Rights reviewer:
- Rights decision: PENDING

## 9. Human evaluation

Reviewer:
Date:
Decision: PENDING
Comments:
