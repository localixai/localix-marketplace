# Rock Paper Scissors

Rock paper scissors in the workbench, one table per project, played against the agent working in
it.
Each round is two **sealed** moves: whoever opens commits first, and the other side sees only a
digest of that move until it has chosen too. The round then reveals both moves, scores them, and the
view checks the revealed move against the digest it showed before.

The table hides the agent's move until the reveal. The chat itself still shows the agent's `play`
call with its arguments, so a player who reads the tool call can see the move: the digest proves
the move was not swapped, not that it stayed unread.

## How a round goes

Openers alternate from round to round; the agent's `next_round` may name one.

- **You open.** Your move is sealed on arrival. The table wakes the chat open in the project with
  the round as the agent may see it — your move as a digest only. The agent answers with
  `rock_paper_scissors` action `play`, and the round is revealed.
- **The agent opens.** The next round wakes the chat. The agent seals its move with `play`, and the
  table shows a face-down card with its digest. Your
  choice reveals the round. The view recomputes the digest in the browser and shows **Digest
  checked**.

## What keeps a move secret

| Who must not see it | What hides it                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------- |
| The user            | Routes answer `viewFor(game, 'you')`: the agent's move travels as its digest alone.            |
| The agent           | The wake and every tool result are built from `viewFor(game, 'agent')`.                        |
| Either, afterwards  | The digest (`sha256(salt:move)`) is shown before the reveal, so a swapped move fails the check. |

No result ever names the agent's own unrevealed move: results are shown to the user too. The guide
tells the agent not to deliberate in writing, because its reasoning and replies are visible. The
tool's own arguments are the agent harness's to show: the mini app cannot hide the agent's `move`
argument from a person who reads the tool call. The table file in the project's storage holds both
moves in the clear, like every first-party game's
state; the mini app does not defend against reading it from disk.

## The agent's tool

| `action`     | Does                                                                        |
| ------------ | --------------------------------------------------------------------------- |
| `play`       | Seals the agent's `move` (`rock`, `paper`, `scissors`), only on its turn.   |
| `state`      | Reads the round, the score and the last result, as the agent may see them.  |
| `next_round` | Starts the next round, opened by `first` (default the user), and offers it. |

A sealed move that answers a wake says that no reply is needed. The move that reveals a round asks
for one short line. `state` is classified `read`; the other actions are `session`.

## Layout

| Location                  | Responsibility                                                    |
| ------------------------- | ----------------------------------------------------------------- |
| `shared/game.ts`          | Rounds, sealed moves, the rules and `viewFor`, the per-side view. |
| `shared/describe.ts`      | The table as text for the agent, built from a view only.          |
| `backend/game-service.ts` | Every change to a project's table; seals each move as it arrives. |
| `backend/ask-agent.ts`    | The wake request: the agent's view, the answering tool, the key.  |
| `backend/routes.ts`       | The table's routes; each answers with the person's view.          |
| `backend/tools.ts`        | The agent's tool.                                                 |
| `ui/`                     | The two hands, the move picker, the digest check.                 |
| `guide.md`                | How the agent plays without giving its move away.                 |

See [Wake a session from a mini app](https://localix.ai/docs/extending--mini-app-wakes) for the wake
contract.
