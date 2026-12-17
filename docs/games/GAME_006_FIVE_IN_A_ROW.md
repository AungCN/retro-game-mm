# Game Specification — five-in-a-row Five in a Row

- Game ID: five-in-a-row
- Display title: Five in a Row
- Status: IN_DEVELOPMENT (draft v0.2, DEC-003)
- Spec owner: Project owner
- Related phase/task: Phase 04 (`tasks/phase-04-game-library.md`), v0.2 update

## 1. Game concept

Freestyle five-in-a-row on a 15×15 board: Black moves first, players alternate placing a stone on any empty intersection, and five or more in an unbroken line wins. A full board is a draw. No opening restrictions (freestyle rules).

Modes: against the computer (Easy, Medium, Hard) or two players on the same device. Undo; Hint highlights a suggested point; autosave and resume.

## 2. Player experience

- Genre: board (traditional, public-domain rules)
- Single-player / multiplayer: single-player vs. computer (Easy, Medium, Hard) or local two-player on one device (no network play)
- Pause behavior: pause button or automatic on hidden tab / focus loss; the board is disabled while paused and any computer search is abandoned and re-requested on resume
- Restart behavior: New game button

## 3. Controls

| Input type | Mapping | Required? |
|---|---|---|
| Mouse / touch | Click/tap an empty point | Yes |
| Keyboard | Arrow keys move the focus square (Home/End along a row); Enter/Space selects; toolbar buttons are reachable with Tab. Points are labelled with column letters A–P (no I) and row numbers | Yes |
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
- Restore behavior: validated structurally (`validateFiveState`); anything invalid is discarded and a new game starts
- Results: games finished against the computer are counted in the local statistics store (wins, losses, draws, streaks); nothing leaves the device

## 6. Offline requirements

- Offline supported: yes — part of the app bundle; no network requests

## 7. Technical implementation

- Renderer: shared DOM board (`board--five`)
- Module: `src/game-modules/five-in-a-row/module.ts`; rules `rules.ts`; computer player `ai.ts` in the shared worker
- Computer player: pattern scoring of open and closed lines around candidate points within two cells of existing stones. Easy picks randomly from the best four; Medium plays the best score; Hard looks one reply ahead over the top ten
- Dependencies: none
- Tests: five-or-more win detection, AI completes its own four and blocks an open four, tampered-save rejection (`tests/unit/v02-games.test.ts`); browser test in `tests/e2e/v02-games.spec.ts`

## 8. Rights and provenance

- Original developer/creator: this project (implementation written by the AI coding agent at the owner's request, 2026-12-17); the rules are traditional and in the public domain
- Code source and license: original; GPL-3.0-or-later (repository licence). No third-party code, engine, opening book or evaluation tables were copied
- Art/sprite/font sources: CSS shapes and Unicode text; no image assets
- Music/sound: none
- Name/trademark notes: "Five in a Row" is a generic description; no branded rule set or name is used
- Permission for offline distribution / mobile packaging: yes (original implementation)
- Rights reviewer:
- Rights decision: PENDING

## 9. Human evaluation

Reviewer:
Date:
Decision: PENDING
Comments:
