# Game and Content Register

The catalogue register required by `AGENTS.md` §6 and `docs/product/GAME_CATALOG_POLICY.md`. One row per distributed game or third-party component. Rights decisions are owner-only. The agent keeps them PENDING.

| ID | Title | Kind | Code origin / licence | Content and data provenance | Name notes | Record | Rights decision |
|---|---|---|---|---|---|---|---|
| comet-courier | Comet Courier | Original arcade game | Original, GPL-3.0-or-later | Shapes drawn in code; synthesized tones | Original name | `GAME_001_COMET_COURIER.md` | PENDING |
| chess | Chess | Traditional board game | Original, GPL-3.0-or-later | Opening names: Lichess chess-openings, CC0-1.0 | Generic | `GAME_002_CHESS.md` | PENDING |
| checkers | Checkers | Traditional board game | Original, GPL-3.0-or-later | None | Generic (English draughts) | `GAME_003_CHECKERS.md` | PENDING |
| reversi | Reversi | Traditional board game | Original, GPL-3.0-or-later | None | "Othello" not used | `GAME_004_REVERSI.md` | PENDING |
| four-in-a-row | Four in a Row | Traditional board game | Original, GPL-3.0-or-later | None | "Connect Four" not used | `GAME_005_FOUR_IN_A_ROW.md` | PENDING |
| five-in-a-row | Five in a Row | Traditional board game | Original, GPL-3.0-or-later | None | Generic | `GAME_006_FIVE_IN_A_ROW.md` | PENDING |
| mancala | Mancala | Traditional board game | Original, GPL-3.0-or-later | None | Generic family name | `GAME_007_MANCALA.md` | PENDING |
| number-place | Number Place | Logic puzzle | Original, GPL-3.0-or-later | Puzzles generated on device | "Sudoku" not used | `GAME_008_NUMBER_PLACE.md` | PENDING |
| slide-puzzle | Slide Puzzle | Sliding puzzle | Original, GPL-3.0-or-later | None | Generic | `GAME_009_SLIDE_PUZZLE.md` | PENDING |
| chess-puzzles | Chess Puzzles | Chess tactics | Original, GPL-3.0-or-later | 240 puzzles from the Lichess puzzle database, CC0-1.0 (retrieved 2026-12-17) | "Lichess" used only for attribution | `GAME_010_CHESS_PUZZLES.md` | PENDING |
| ps1-player | PS1 Player (BYOR) | Emulator front end | Original shell; EmulatorJS 4.2.3 (GPL-3.0) and the PCSX ReARMed core (GPL-2.0 per libretro core info), fetched with integrity pins | No games, ROMs or BIOS distributed; the user supplies their own | Platform name used descriptively | `PS1_PLAYER_SPEC.md` | PENDING |
| (component) stockfish | Stockfish 19 lite WASM (optional) | Chess engine | GPL-3.0, npm `stockfish@19.0.2`, fetched with integrity pins, not committed | — | Engine name used for identification | `COMPONENT_STOCKFISH.md` | PENDING |

Research behind the v0.2 additions, including rejected sources and why: `docs/research/RESEARCH_2026-12_GAMES_AND_FEATURES.md`.
