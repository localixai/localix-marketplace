# Chess

A chess board in the workbench, one per project, played against the agent working in it. It follows
the Checkers mini app's shape: a move on the board wakes the chat open in the project through the
host's wake contract, and the agent answers with the mini app's own tool.

For people using it, see the games guide: [games.md](../../docs/games.md).

## How a game goes

1. You move on the board: click a piece, then the square it goes to. A pawn reaching the last rank
   asks which piece it becomes. The board asks the host to wake the chat open in its project, with
   the position, the FEN, the legal moves and the tools that answer it (`ctx.host.wake`).
2. The host starts a turn in that chat; the agent reaches the game through the mini app's tools.
3. The agent calls `chess` with action `move` and one of the legal moves, in SAN. While the game
   goes on, the result tells it no reply is needed — the board shows the move. When a game
   ends, the result appears over the board.

White moves first, and your colour alternates from game to game; the table keeps the score. The
board is always drawn from your side. When no chat can take the turn (none is open in the
project), the board says so and offers to ask again.

## Rules

Every rule comes from [chess.js](https://github.com/jhlywa/chess.js) (BSD-2-Clause), behind one
module, `shared/position.ts`: legal moves with castling, en passant and promotion; check and
checkmate; draws by stalemate, threefold repetition, the fifty-move rule and insufficient material.
The position is replayed from the moves played, never trusted from a stored FEN, because threefold
repetition is decided on the history.

## One board per project

The board is a project-scoped work item: each project has its own, and opening it in another project
opens that project's. The game lives in the project's storage (`ctx.projectStorage`). Every route
and tool acts on the project the board belongs to — `c.env.projectId` in a route, the call's own
project in a tool — so switching projects never moves a game, and an agent never plays another
project's board. When a game ends, the result asks the agent to save observations about play in its
memory, where the agent has one. Whether it can write there depends on its permission rules.

## The agent's tool

One tool, `chess`, groups its operations under `action`; the agent reaches it through
Localix's tool server.

| `action`   | Does                                                              |
| ---------- | ----------------------------------------------------------------- |
| `move`     | Plays one legal move in SAN ("Nf3", "O-O", "e8=Q"), on its turn.  |
| `state`    | Reads the position, the FEN, the moves, whose turn and the score. |
| `new_game` | Starts the next game at this project's table and offers its board.   |
| `resign`   | Gives up a game the agent judges lost; you win.                   |

## Layout

| Location                  | Responsibility                                                 |
| ------------------------- | -------------------------------------------------------------- |
| `shared/position.ts`      | The one door to chess.js: positions, legal moves, how it ends. |
| `shared/game.ts`          | The contract and the one function that plays a move.           |
| `shared/describe.ts`      | The game as text for the agent.                                |
| `shared/resource.ts`      | The board's URI and work item kind.                    |
| `backend/game-service.ts` | Every change to a project's game, and when the agent is asked.    |
| `backend/ask-agent.ts`    | The wake request: the position, the answering tools, the key.  |
| `backend/routes.ts`       | The board's routes; each answers with the new game.            |
| `backend/tools.ts`        | The agent's tools.                                             |
| `ui/`                     | The board, the move being built, the turn line and the result. |
| `guide.md`                | How the agent plays and talks about a game.                    |

State is kept with `openJsonStore` and announced by `createJsonStoreFeed`, both from
`@localixai/mini-app-sdk/backend`; the view reads it with `useTableGame` from
`@localixai/mini-app-sdk/ui/game-table`. A store write announces a change over the realtime feed,
and a visible board re-reads its snapshot. A healthy feed has no periodic read; when unavailable,
the board polls every 800 ms during agent activity or 4 seconds while idle. Showing the pane or
reconnecting reconciles its state.

See [Wake a session from a mini app](https://localix.ai/docs/extending--mini-app-wakes) for the
contract.

## Permissions and synchronization

The tool classifies `state` as `read` and game-changing actions as `session`. Its static
`mutates: true` flag therefore does not make every action an external mutation. Agent rules and
conversation permission modes still apply.

## Source of truth

- [Mini app manifest](mini-app.json) and [agent guide](guide.md)
- [Tool actions and effect classification](backend/tools.ts)
- [Game state and transitions](shared/game.ts)
- [Wake requests](backend/ask-agent.ts)
- [Visible snapshot and fallback cadence](ui/game/useGame.ts)
- [Shared store
  synchronization](https://github.com/localixai/localix-studio/blob/main/packages/mini-app-sdk/src/ui/store-snapshot.ts)
