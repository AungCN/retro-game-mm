# Game Specification — four-in-a-row Four in a Row

- Game ID: four-in-a-row
- Display title: Four in a Row
- Status: IN_DEVELOPMENT (draft v0.2, DEC-003)
- Spec owner: Project owner
- Related phase/task: Phase 04 (`tasks/phase-04-game-library.md`), v0.2 update

## 1. Game concept

Two players take turns dropping discs into a 7-column, 6-row upright grid; a disc falls to the lowest empty cell. Four of one colour in a line (horizontal, vertical or diagonal) wins; a full board is a draw. Red moves first.

Modes: against the computer (Easy, Medium, Hard) or two players on the same device. Undo; Hint highlights a suggested column; autosave and resume.

## 2. Player experience

- Genre: board (traditional connection game)
- Single-player / multiplayer: single-player vs. computer (Easy, Medium, Hard) or local two-player on one device (no network play)
- Pause behavior: pause button or automatic on hidden tab / focus loss; the board is disabled while paused and any computer search is abandoned and re-requested on resume
- Restart behavior: New game button

## 3. Controls

| Input type | Mapping | Required? |
|---|---|---|
| Mouse / touch | Click/tap any cell of a column to drop a disc there | Yes |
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
- Restore behavior: validated structurally (`validateFourState`); anything invalid is discarded and a new game starts
- Results: games finished against the computer are counted in the local statistics store (wins, losses, draws, streaks); nothing leaves the device

## 6. Offline requirements

- Offline supported: yes — part of the app bundle; no network requests

## 7. Technical implementation

- Renderer: shared DOM board (`src/game-modules/board/BoardView.ts`, class `board--four`)
- Module: `src/game-modules/four-in-a-row/module.ts` (extends `BoardGameModule`); rules `rules.ts` (69 precomputed winning windows); computer player `ai.ts` in the shared worker
- Computer player: negamax with alpha-beta, centre-first move ordering, a window-count evaluation, depth 2/5/8 and a 400,000-node cap per move. Strength against people has not been measured
- Dependencies: none
- Tests: win detection (horizontal, vertical, diagonal), columns fill bottom-up and a full column is refused, AI takes a win and blocks a loss, tampered-save rejection (`tests/unit/v02-games.test.ts`); browser test in `tests/e2e/v02-games.spec.ts`

## 8. Rights and provenance

- Original developer/creator: this project (implementation written by the AI coding agent at the owner's request, 2026-12-17); the rules are a traditional connection game and are not protected
- Code source and license: original; GPL-3.0-or-later (repository licence). No third-party code, engine, opening book or evaluation tables were copied
- Art/sprite/font sources: CSS shapes and Unicode text; no image assets
- Music/sound: none
- Name/trademark notes: "Four in a Row" is a generic description. The trademarked name "Connect Four" (Hasbro) and its artwork are deliberately not used
- Permission for offline distribution / mobile packaging: yes (original implementation)
- Rights reviewer:
- Rights decision: PENDING

## 9. Human evaluation

Reviewer:
Date:
Decision: PENDING
Comments:
