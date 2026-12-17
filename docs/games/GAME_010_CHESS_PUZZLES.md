# Game Specification — chess-puzzles Chess Puzzles

- Game ID: chess-puzzles
- Display title: Chess Puzzles
- Status: IN_DEVELOPMENT (draft v0.2, DEC-003)
- Spec owner: Project owner
- Related phase/task: Phase 04 (`tasks/phase-04-game-library.md`), v0.2 update

## 1. Game concept

Tactical chess puzzles from real games. The opponent's last move is played on the board; the player finds the best reply and continues the line, and the opponent's answers are played automatically. A move counts as correct if it matches the puzzle line, or if it gives checkmate (as Lichess also accepts). A puzzle of the day is chosen by date; Next puzzle prefers unsolved puzzles in the chosen rating band. Hint highlights the piece to move; Show solution plays out the rest of the line. The board is shown from the player's side.

## 2. Player experience

- Genre: puzzle (chess tactics)
- Single-player / multiplayer: single-player
- Pause behavior: pause button or automatic on hidden tab / focus loss; the board is disabled while paused
- Restart behavior: Daily puzzle / Next puzzle buttons

## 3. Controls

| Input type | Mapping | Required? |
|---|---|---|
| Mouse / touch | Click/tap a piece, then its destination | Yes |
| Keyboard | Arrow keys move the focus square; Enter/Space selects and moves | Yes |
| Gamepad | Not supported | No |

The board is an ARIA grid of real buttons with one tab stop; every cell has a spoken label, and turn/result changes are announced through a status region.

## 4. Platform and viewport

- Orientation: any; the board scales to the viewport (side panel moves below on narrow screens)
- Audio: none
- Reduced motion: no animations

## 5. Save data

- Save supported: yes — current puzzle id, position in the line, mistakes, whether the solution was shown, daily flag, and the ids of solved puzzles (last 1,000)
- Schema version: 1
- Save trigger: after every move and on pause/exit
- Restore behavior: validated (`validatePuzzleState`): the id must exist in the bundled pack and the step must be in range; a save made between the player's move and the scripted reply resumes after the reply
- Results: a solved puzzle counts as a win and "Show solution" as a loss in the local statistics store

## 6. Offline requirements

- Offline supported: yes — the puzzle pack is part of the app bundle; no network requests at play time

## 7. Technical implementation

- Renderer: shared DOM board; chess rules reused from `src/game-modules/chess/rules.ts` (FEN, UCI helpers)
- Module: `src/game-modules/chess-puzzles/module.ts` (extends `SoloBoardModule`)
- Data: `src/game-modules/chess-puzzles/puzzles.json`, 240 puzzles (47 KB), built by `npm run build:chess-data` (`scripts/build-chess-data.ts`). The script reads 1,000 rows through the Hugging Face datasets-server API (`Lichess/chess-puzzles`, split `train`). It keeps puzzles with popularity ≥ 85, ≥ 500 plays, rating deviation ≤ 90 and 2–8 moves, 60 per rating band (<1200, 1200–1599, 1600–1999, 2000+). Every line is replayed through our move generator and dropped if any move is illegal. Retrieved 2026-12-17; ratings 537–2765
- Dependencies: none at runtime; the build script uses only Node built-ins
- Tests: every bundled line is legal, the expected move and alternative mates are accepted and a wrong move is rejected, the daily pick is deterministic, saved-state validation (`tests/unit/chess-data.test.ts`); browser test solves the day's puzzle, then uses hint, show solution, the results panel and clearing statistics (`tests/e2e/v02-games.spec.ts`)

## 8. Rights and provenance

- Original developer/creator: game module written by the AI coding agent at the owner's request (2026-12-17). Puzzle positions and solutions: the Lichess puzzle database (database.lichess.org; Hugging Face `Lichess/chess-puzzles`)
- Code source and license: module original, GPL-3.0-or-later. Puzzle data: **CC0-1.0** (public-domain dedication) as stated on the dataset card and on database.lichess.org; attribution is not required, but the game credits "the Lichess puzzle database (CC0)" as a courtesy
- Data retained: puzzle id, FEN, UCI moves, rating, themes. Lichess game URLs and opening tags are not included
- Art/sprite/font sources: Unicode chess symbols; no image assets
- Music/sound: none
- Name/trademark notes: "Lichess" is used only for attribution, never as product branding
- Permission for offline distribution / mobile packaging: yes (CC0 data, original code)
- Rights reviewer:
- Rights decision: PENDING

## 9. Human evaluation

Reviewer:
Date:
Decision: PENDING
Comments:
