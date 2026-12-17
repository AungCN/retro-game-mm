# Game Specification — mancala Mancala

- Game ID: mancala
- Display title: Mancala
- Status: IN_DEVELOPMENT (draft v0.2, DEC-003)
- Spec owner: Project owner
- Related phase/task: Phase 04 (`tasks/phase-04-game-library.md`), v0.2 update

## 1. Game concept

The six-pit, four-seed Kalah variant of mancala. Each player has six pits and a store. A move picks up all seeds from one of your pits and sows them one by one counter-clockwise, skipping the opponent's store. Ending in your own store gives another turn. Ending in one of your own empty pits captures that seed plus the seeds in the opposite pit, when that pit is not empty. When one side has no seeds left, the other side collects its remaining seeds and the larger store wins.

Modes: against the computer (Easy, Medium, Hard) or two players on the same device (South/North). Undo; Hint highlights a suggested pit; autosave and resume.

## 2. Player experience

- Genre: board (traditional count-and-capture game)
- Single-player / multiplayer: single-player vs. computer (Easy, Medium, Hard) or local two-player on one device (no network play)
- Pause behavior: pause button or automatic on hidden tab / focus loss; the board is disabled while paused and any computer search is abandoned and re-requested on resume
- Restart behavior: New game button

## 3. Controls

| Input type | Mapping | Required? |
|---|---|---|
| Mouse / touch | Click/tap one of your pits that has seeds | Yes |
| Keyboard | Arrow keys move the focus square (Home/End along a row); Enter/Space selects; toolbar buttons are reachable with Tab | Yes |
| Gamepad | Not supported | No |

The board is an ARIA grid of real buttons with one tab stop; every cell has a spoken label, and turn/result changes are announced through a status region.

## 4. Platform and viewport

- Orientation: any; the board scales to the viewport (side panel moves below on narrow screens)
- Audio: none
- Reduced motion: no animations

## 5. Save data

- Save supported: yes — mode, level and current position
- Schema version: 1
- Save trigger: after every move and on pause/exit
- Restore behavior: validated structurally (`validateMancalaState`); anything invalid is discarded and a new game starts
- Results: games finished against the computer are counted in the local statistics store (wins, losses, draws, streaks); nothing leaves the device; validation also requires exactly 48 seeds in total

## 6. Offline requirements

- Offline supported: yes — part of the app bundle; no network requests

## 7. Technical implementation

- Renderer: shared DOM board laid out as 2×8 (`board--mancala`): stores at the ends, pits in two rows
- Module: `src/game-modules/mancala/module.ts`; rules `rules.ts`; computer player `ai.ts` in the shared worker
- Computer player: alpha-beta minimax that handles extra turns, store-difference evaluation, depth 2/6/10
- Dependencies: none
- Tests: sowing and seed conservation, extra turn, skipping the opponent's store, capture, end-of-game sweep, random self-play always conserving 48 seeds and ending, computer returns a legal pit, tampered-save rejection (`tests/unit/v02-games.test.ts`); browser test in `tests/e2e/v02-games.spec.ts`

## 8. Rights and provenance

- Original developer/creator: this project (implementation written by the AI coding agent at the owner's request, 2026-12-17); mancala is a traditional family of games; the Kalah rule set is not protected
- Code source and license: original; GPL-3.0-or-later (repository licence). No third-party code, engine, opening book or evaluation tables were copied
- Art/sprite/font sources: CSS shapes and Unicode text; no image assets
- Music/sound: none
- Name/trademark notes: "Mancala" is the generic family name. The name "Kalah" is used only descriptively in this document, not in the product
- Permission for offline distribution / mobile packaging: yes (original implementation)
- Rights reviewer:
- Rights decision: PENDING

## 9. Human evaluation

Reviewer:
Date:
Decision: PENDING
Comments:
