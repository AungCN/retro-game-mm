# Game Specification — number-place Number Place

- Game ID: number-place
- Display title: Number Place
- Status: IN_DEVELOPMENT (draft v0.2, DEC-003)
- Spec owner: Project owner
- Related phase/task: Phase 04 (`tasks/phase-04-game-library.md`), v0.2 update

## 1. Game concept

A 9×9 logic puzzle: fill every row, column and 3×3 box with the digits 1–9. Each puzzle is generated on the device with exactly one solution, at Easy, Medium or Hard. Generation targets 40, 32 or 26 givens using symmetric clue removal with a uniqueness check; it stops early when removing more would break uniqueness, so a puzzle can keep a few extra givens. Pencil-mark notes, a digit pad, a mistakes counter and hints (fills one correct cell).

## 2. Player experience

- Genre: puzzle (logic)
- Single-player / multiplayer: single-player
- Pause behavior: pause button or automatic on hidden tab / focus loss; the board is disabled while paused
- Restart behavior: New puzzle at the chosen difficulty

## 3. Controls

| Input type | Mapping | Required? |
|---|---|---|
| Mouse / touch | Tap a cell, then a digit on the pad; Notes toggles pencil marks; Erase clears | Yes |
| Keyboard | Arrow keys move; 1–9 enters; 0, Backspace or Delete erases; N toggles notes | Yes |
| Gamepad | Not supported | No |

The board is an ARIA grid of real buttons with one tab stop; every cell has a spoken label, and turn/result changes are announced through a status region.

## 4. Platform and viewport

- Orientation: any; the board scales to the viewport (side panel moves below on narrow screens)
- Audio: none
- Reduced motion: no animations

## 5. Save data

- Save supported: yes — givens, entries, notes, solution, difficulty, mistakes and hints used
- Schema version: 1
- Save trigger: after every change and on pause/exit
- Restore behavior: validated (`validateNumberPlaceState`), including that the givens agree with the stored solution; anything invalid is discarded and a new puzzle starts
- Results: each solved puzzle is counted in the local statistics store

## 6. Offline requirements

- Offline supported: yes — part of the app bundle; no network requests

## 7. Technical implementation

- Renderer: shared DOM board (`board--numbers`) with box borders
- Module: `src/game-modules/number-place/module.ts` (extends `SoloBoardModule`); generator and solver `rules.ts` (backtracking with peer sets, solution counting stops at two)
- No external puzzle data: Hugging Face sudoku datasets were reviewed but their licences were unclear (see the research report)
- Dependencies: none
- Tests: every difficulty yields a unique solution that matches the solver, givens near the target, valid solution grids, conflict detection, tampered-save rejection (givens must agree with the solution) (`tests/unit/v02-games.test.ts`); browser test (hint, notes on the focused cell, erase) in `tests/e2e/v02-games.spec.ts`

## 8. Rights and provenance

- Original developer/creator: this project (implementation written by the AI coding agent at the owner's request, 2026-12-17); the puzzle type is in the public domain and every puzzle is generated locally
- Code source and license: original; GPL-3.0-or-later (repository licence). No third-party code, engine, opening book or evaluation tables were copied
- Art/sprite/font sources: CSS shapes and Unicode text; no image assets
- Music/sound: none
- Name/trademark notes: "Number Place" is the generic name under which the puzzle was first published. "Sudoku" is a registered trademark in some countries (Nikoli), so it is not used as the product name
- Permission for offline distribution / mobile packaging: yes (original implementation)
- Rights reviewer:
- Rights decision: PENDING

## 9. Human evaluation

Reviewer:
Date:
Decision: PENDING
Comments:
