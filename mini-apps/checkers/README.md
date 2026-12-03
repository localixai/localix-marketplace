# Checkers

A checkers board (Russian draughts) in the workbench, one per project, played against the agent
working in it. It follows the Tic-Tac-Toe mini app's shape: a move on the board wakes the chat open
in the project through the host's wake contract, and the agent answers with the mini app's own tool.

For people using it, see the games guide: [games.md](../../docs/games.md).

## How a game goes

1. You move on the board: click a piece, then each square it lands on. The board asks the host to
   wake the chat open in its project, with the position, the legal moves and the tools that answer
   it (`ctx.host.wake`).
2. The host starts a turn in that chat; the agent reaches the game through the mini app's tools.
3. The agent calls `checkers` with action `move` and one of the legal moves. While the game goes on
   the result tells it no reply is needed — the board shows the move. When a game ends, the
   result appears over the board.

White moves first, and your colour alternates from game to game, so the agent opens every other
game; the table keeps the score. The board is always drawn from your side.

When no chat can take the turn (none is open in the project), the board says so and offers to ask
again. If the board cannot load, **Try again** retries the read without reopening the workbench.

## One board per project

The board is a project-scoped work item: each project has its own, and opening it in another project
opens that project's. The game lives in the project's storage (`ctx.projectStorage`). Every route
and tool acts on the project the board belongs to — `c.env.projectId` in a route, the call's own
project in a tool — so switching projects never moves a game, and an agent never plays another
project's board. When a game ends, the result asks the agent to save observations in its memory,
where the agent has one. Whether it can write there depends on its permission rules.

## Rules

Russian draughts on the 32 dark squares of an 8×8 board:

- A capture is compulsory, and a capture that can go on must go on; among captures, any may be
  chosen.
- Men step forward one square and capture in all four directions.
- Kings move and capture any distance along a free diagonal; when some landings let a capture go on,
  the king must take one of those.
- A man that reaches the far row mid-capture is crowned and carries on as a king.
- Captured pieces leave the board only when the move ends, so none is jumped twice.
- A side with no move left loses; fifteen moves each with no capture and no man moved is a draw.

## The agent's tool

One tool, `checkers`, groups its operations under `action`; the agent reaches it through
Localix's tool server.

| `action`   | Does                                                                 |
| ---------- | -------------------------------------------------------------------- |
| `move`     | Plays one legal move in notation ("c3-d4", "c3:e5:g3"), on its turn. |
| `state`    | Reads the position, whose turn it is and the legal moves.            |
| `new_game` | Starts the next game at this project's table and offers its board.   |
| `resign`   | Gives up a game the agent judges lost; you win.                      |

It never wakes the chat: a tool call is already the agent's turn, and a tool that woke the agent
would wake it again on every move.

## Layout

| Location                  | Responsibility                                                 |
| ------------------------- | -------------------------------------------------------------- |
| `shared/rules.ts`         | The rules: legal moves, captures, crowning.                    |
| `shared/game.ts`          | The contract and the one function that plays a move.           |
| `shared/notation.ts`      | Squares and moves as text ("c3", "c3:e5:g3"), and the parser.  |
| `shared/resource.ts`      | The board's URI and work item kind.                    |
| `shared/describe.ts`      | The game as text for the agent.                                |
| `backend/game-service.ts` | Every change to the game, and when the agent is asked to move. |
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
