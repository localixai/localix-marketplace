# Tic-Tac-Toe

A tic-tac-toe board in the workbench, one per project, played against the agent working in it. It
uses the host's wake contract: a move on the board starts a turn in the chat open in the project,
and the agent answers with the mini app's tool.

For people using it, see the games guide: [games.md](../../docs/games.md).

## How a game goes

1. You play X on the board. The board asks the host to wake the chat open in its project, with the
   position and the tools that answer it (`ctx.host.wake`).
2. The host starts a turn in that chat; the agent reaches the game through the mini app's tools.
3. The agent calls `tic_tac_toe` with action `move`. While the game goes on, the result tells it no
   reply is needed — the board shows the move. When a game ends, the result appears over the
   board.

Who opens alternates from game to game, and the table keeps the score. When no chat can take the
turn (none is open in the project), the board says so and offers to ask again. If the board cannot
load, **Try again** retries the read without reopening the workbench.

## One board per project

The board is a project-scoped work item: each project has its own, and opening it in another
project opens that project's. The game lives in the project's storage (`ctx.projectStorage`). Every
route and tool acts on the project the board belongs to — `c.env.projectId` in a route, the call's
own project in a tool — so switching projects never moves a game, and an agent never plays another
project's board.

## The agent's tool

One tool, `tic_tac_toe`, groups its operations under `action`; the agent reaches it through
Localix's tool server.

| `action`   | Does                                                                |
| ---------- | ------------------------------------------------------------------- |
| `move`     | Plays O at a `cell` 1–9, only on the agent's turn.                  |
| `state`    | Reads the position, whose turn it is, the free cells and the score. |
| `new_game` | Starts the next game at this project's table and offers its board.  |

It never wakes the chat: a tool call is already the agent's turn, and a tool that woke the agent
would wake it again on every move. When a game ends, the result asks the agent to save observations
about play in its memory, where the agent has one. Whether it can write there depends on its
permission rules.

## Layout

| Location                  | Responsibility                                                |
| ------------------------- | ------------------------------------------------------------- |
| `shared/game.ts`          | The contract and the rules: moves, wins, draws, the score.    |
| `shared/describe.ts`      | The game as text for the agent.                               |
| `shared/resource.ts`      | The board's URI and work item kind.                           |
| `backend/game-service.ts` | Every change to a project's game, and when the agent is asked. |
| `backend/ask-agent.ts`    | The wake request: the position, the answering tools, the key. |
| `backend/routes.ts`       | The board's routes; each answers with the new game.           |
| `backend/tools.ts`        | The agent's tools.                                            |
| `ui/`                     | The board, the turn line and the result card.                 |
| `guide.md`                | How the agent plays and talks about a game.                   |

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
