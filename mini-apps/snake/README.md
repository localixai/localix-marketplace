# Snake

This mini app adds a Snake board per project. The person steers with the arrow keys or a swipe.
The agent's `snake` tool only reads the board and starts a game; it never steers.

For people using it, see the user guide: [snake.md](docs/snake.md).

| Path                      | What it holds                                                              |
| ------------------------- | -------------------------------------------------------------------------- |
| `shared/game.ts`          | The rules: one tick, the seeded food and the look-ahead.                   |
| `shared/describe.ts`      | The board as text for the agent: tool results.                              |
| `backend/game-service.ts` | The board at each project and the replay of the person's turns.           |
| `backend/tools.ts`        | The agent's read-only tool.                                                |
| `ui/game/useHumanRun.ts`  | The person's game, played in the view and saved in batches.                |
| `ui/game/`                | The board, the status and the result card.                                 |

The person's game runs in the view at one tick per 150 ms, with the same pure rules the backend has.
The view saves the headings it played about every two seconds and when the game ends. The backend
replays them from the stored board; food comes from a seeded generator kept in the game, so the
saved board is the one on screen. Which ticks are due is derived from the time of the last one.

## Source of truth

- [Mini app manifest](mini-app.json) and [agent guide](guide.md)
- [Rules](shared/game.ts)
- [The person's run](ui/game/useHumanRun.ts)
