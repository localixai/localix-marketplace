# Kanban board

The Kanban board is a mini app that gives every project its own passive task board: epics,
tasks, dependencies, checklists, owners and blockers, kept by you and the agent working in that
project. Use
this page to plan multi-part work so its state stays visible and durable.

![Release tasks arranged by status, with owners and labels](assets/board--2026-10-09.png)

The 9 October capture uses four illustrative cards in an isolated demo project. A real keyboard move
placed **Write release notes** in Ready; the Done cards were seeded, not completed by an agent run.
Empty columns are collapsed to keep the cards readable.

## Terminology

| Term    | Meaning                                                                  | Boundary                                                           |
| ------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------ |
| Board   | The tasks of one project, stored in that project's mini app folder.      | There is no global board; deleting the project deletes it.         |
| Card    | One task or epic on the board, addressed as `LX-<n>`.                    | Numbers are per board; ordinary deletion does not reuse them.      |
| Epic    | A card that groups tasks.                                                | An epic cannot be taken; take one of its tasks.                    |
| Take    | The agent's act of claiming a card: it becomes the owner, `in_progress`. | Refused while a dependency is not `done`.                          |
| Passive | The board records work and never starts it.                              | No card state starts a run or wakes an agent.                      |
| Review  | A column a person moves a card to while looking at it.                   | Not `done`: it does not release dependents or finish its epic.     |

## What you can do

| Action                           | How                                                                         | Boundary                                                          |
| -------------------------------- | --------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| Open the board                   | The **Board** rail button, a board link in the transcript, or search.       | The board follows the project it belongs to.                      |
| Add and edit cards               | The board's create dialog and task panel, or ask the agent.                 | A card's owner is you or the agent, or nobody yet.                |
| Move cards                       | Drag, keyboard moves or the card menu; a drag of many cards lands together. | You cannot cancel a card; only the agent closes one as cancelled. |
| Approve a reviewed card          | **Approve** on a card in **Review**, or move it to **Done**.                | Moving it to **Ready** sends it back for more work.               |
| Turn review comments into a card | **Task** beside **Send** in a comment batch.                                | The card lands in the backlog with the commented files attached.  |
| Search cards                     | Global search, the **Tasks** group (`task:` prefix).                        | Searches only the board of the project the search runs in.        |

## How the agent works with it

The agent working in the project (Claude Code, Codex or any ACP agent) reaches the board only
through the mini app's `kanban` tool. Its actions are `list`, `search`, `create`, `update`, `take`,
`complete`, `block`, `reorder`, `delete` and `detail`. The agent does not see the board on screen:
it reads it with `list` and `detail`.

1. The agent puts multi-part, durable work on the board; a small single deliverable needs no card. A
   `create` batch may wire dependencies to earlier entries by title. Its result offers the board,
   which the agent links when the person should see it.
2. To do a card itself, the agent calls `take`, which assigns the card to the agent (`@agent`).
   `take` accepts tasks in `backlog`, `ready` or `blocked`, with all dependencies `done`, and never
   a card assigned to you.
3. For a card a subagent should do, or for isolated side work, the agent starts a subagent with the
   card's `detail` as the task. A child knows nothing about the board: the card
   stays the parent's to complete or block after it reviews the report.
4. While it works, the agent ticks checklist items with `update`: `items` is the whole list, and an
   entry written as `{ text, done }` sets that item's tick.
5. The agent calls `complete`, which names the cards it released and any checklist items still
   unticked, or `block` with the obstacle. `items_done: true` ticks the whole checklist in the same
   call, and completing a card that is already done changes nothing.
6. An epic is created without a checklist of its own.
7. An epic is never taken, and its status is its own: the board does not close it. The completion
   that finishes an epic's last task says so, and the agent closes the epic with `complete`.

A tool `create` batch saves entries one by one. If a later entry is refused, the earlier cards
remain and the reply names the refused entry; retry only the missing work. A filesystem or other
unexpected failure can also leave earlier entries saved. This differs from a multi-card drag, which
validates and saves the complete move batch together.

The agent reads and edits every card. Reassigning a card that is `in_progress` or in `review` puts
it back to `ready`, so its new owner can `take` it.

### Cards for you

A card has one of two owners: the agent (`agent: "agent"`) or you (`agent: "user"`). A card
assigned to you waits for you: the board shows it with a person icon and "you". No notification is
raised; the agent says so in its reply. Agents cannot `take` or `complete` such a card; the tool answers
"LX-n is assigned to the person; it waits for them." Move your own cards on the board as usual.

Each workflow move has one action. `update` changes a card's text, owner, epic, priority,
dependencies and checklist, and moves it only to `backlog`, `ready` or `cancelled`: `in_progress` is
reached through `take`, which checks dependencies, `done` through `complete` and `blocked` through
`block`. An action refuses, by name, a field it does not read, rather than ignoring it.

## Statuses

| Status        | Meaning                                      |
| ------------- | -------------------------------------------- |
| `backlog`     | Recorded work that nobody has selected yet.  |
| `ready`       | Prepared for an agent to take.               |
| `in_progress` | An agent took responsibility.                |
| `blocked`     | Work cannot continue; the card explains why. |
| `review`      | A person is looking at the card.             |
| `done`        | Work was marked complete.                    |
| `cancelled`   | Work was explicitly abandoned; final.        |

A cancelled card cannot change status again, but its fields can still be edited or it can be
deleted. Create a new task to resume its work. A `done` card can be reopened. Moving a blocked card
back to `ready` clears its blocker.

## How it works

The board is stored as one JSON file per project under that project's mini app folder, which the
host removes when the project is deleted. Every write runs one at a time per board, validates its
dependencies and parent before it lands, and is announced to every open view only after it reached
the disk. The agent's tool and the board's routes run in separate backend loads and still share one
write queue.

| Surface        | Mechanism                                                                             |
| -------------- | ------------------------------------------------------------------------------------- |
| Agent tool     | `kanban`, acting on the project the call runs in.                                        |
| View routes    | `/rpc/kanban/*`, served only for a project the user owns.                                |
| Live updates   | A mini app websocket stream (`b` frames) per project, checked against the socket's user. |
| Search         | A `kanban:tasks` search provider.                                                        |

## Configuration

| Control                         | Effect                                                                         | Default      |
| ------------------------------- | ------------------------------------------------------------------------------ | ------------ |
| The **Kanban board** mini app   | the Store (Mini apps), `/mini-app disable kanban`, or a `mini-app:kanban` rule | On once installed |
| The `kanban` tool for one agent | A `tool:kanban` rule with effect `deny` removes it                             | Allowed      |

See [Capabilities](https://localix.ai/docs/features--capabilities#mini-app-tools-and-plugins) for how a mini app rule and a tool
rule differ.

## Limits

- A missing, unreadable, or invalid `board.json` reads as an empty board. A later successful write
  can replace it and restart card numbering; the store does not preserve or repair malformed
  contents. If an existing board unexpectedly appears empty, inspect or restore its file before
  creating new cards.
- Tool `list` and `search` return at most 50 cards in board order and report when there are more.
  Narrow the search or request a known card with `detail`; an absent list entry is not proof that
  the card does not exist.
- Deleting a card removes its dependency edges from other cards. Deleting an epic leaves its child
  tasks on the board without that parent; it does not delete their work.
- The board never runs anything. Nothing checks a `done` card; the agent's report and the chat are
  the record of what changed and how it was verified.
- The agent reads the board with `list` when it needs it; nothing puts the board into its context.
- Card usage and cost are not attributed per card.

## Related guides

- [Subagents](https://localix.ai/docs/features--delegation)
- [Capabilities](https://localix.ai/docs/features--capabilities)
- [Mini apps](https://localix.ai/docs/extending--mini-apps)

## Source of truth

- [Mini app manifest](../mini-app.json)
  and
  [backend registration](../backend/index.ts)
- [Board operations](../backend/operations.ts)
  and
  [workflow rules](../shared/rules.ts)
- [Per-project store](../backend/store.ts)
  and [service](../backend/service.ts)
- [Agent tool](../backend/tools.ts)
- [Search provider](../backend/references.ts)
- [UI registration](../ui/register.tsx)
