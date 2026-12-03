# Kanban board

A passive task board per project: epics, tasks, dependencies, checklists, owners and blockers, kept
by the person and the agent working in that project. The board records work; it never starts it. The product page
is [docs/task-board.md](docs/task-board.md).

## One board per project

The board is a project-scoped work item: each project has its own, opening it from another project
opens that project's, and deleting the project removes it. It is stored as `board.json` in the
project's storage (`ctx.projectStorage`), which the host deletes with the project. Every route and
the tool act on the project the board belongs to — `c.env.projectId` in a route (set only once the
host checked the user owns it), the call's own project (`context.project`) in the tool.

## Writes

Every write is a pure operation from one board value to the next (`backend/operations.ts`): it
validates and then writes, so a refusal changes nothing. `backend/store.ts` runs them one at a time
per board and announces the change only after it is on disk. The queue and the listeners live on
`globalThis`, because the host imports the mini app afresh for every run's tools and the tool's
writes must still reach the board a person has open.

## The agent's tool

One tool, `kanban`, with an `action`: `list`, `search`, `create`, `update`, `take`, `complete`,
`block`, `reorder`, `delete`, `detail`. A card has one of two owners, the project's agent
(`agent`) or the person (`user`); `take` assigns it to the agent, and a card the person owns waits
for them. Isolated side work can go to a subagent, using `detail` as its prompt. The board never
runs it.

Each move has one action: `take` (dependencies, owner) reaches `in_progress`, `complete` reaches
`done`, `block` reaches `blocked`; `update` edits a card and moves it only to `backlog`, `ready` or
`cancelled`. `update items` replaces the checklist, and `{ text, done }` ticks an item. A field an
action does not read is refused by name (`backend/tool-input.ts`), never dropped. An epic is closed
with `complete` too; the completion that finishes its last task names it.

The conversation's agent reads and edits the whole board. `complete` moves a card to `done` (a
person moves cards to `review` on the board). Reassigning an `in_progress` or `review` card resets
it to `ready` for its new owner.

## Limits

- A missing, unreadable, or invalid board file reads as an empty board. A later successful write can
  replace it; the store does not preserve malformed file contents or repair them.
- A completed card is a recorded result, not independent verification. The board starts no work.
- Pure-operation validation failures write nothing. Filesystem write failures reject before events
  are announced.

## Layout

| Location                | Responsibility                                                       |
| ----------------------- | -------------------------------------------------------------------- |
| `shared/contracts.ts`   | The board, card and request schemas; every type derives from one.    |
| `shared/rules.ts`       | Which moves each actor may make, and when a card can be taken.       |
| `shared/resource.ts`    | Routes, work-item kinds, the live stream and the board's URIs.       |
| `shared/tool.ts`        | The tool's name, actions and result details.                         |
| `backend/operations.ts` | Every write as a pure function.                                      |
| `backend/store.ts`      | One board file: ordered writes, atomic saves, announcements.         |
| `backend/service.ts`    | Input validation, owner assignment, one operation per write.         |
| `backend/tools.ts`      | The `kanban` tool.                                                   |
| `backend/tool-input.ts` | Which fields each action reads; the moves `update` leaves to others. |
| `backend/describe.ts`   | The board as the model reads it; card reference resolution.          |
| `backend/routes.ts`     | The view's routes.                                                   |
| `backend/ws-frames.ts`  | The live stream, checked against the socket's user.                  |
| `backend/references.ts` | The search provider.                                                 |
| `ui/register.tsx`       | Work items, rail, anchors, search, the comment action.               |

## Source of truth

- [Mini app manifest](mini-app.json)
- [Action vocabulary](shared/tool.ts)
- [Per-action fields and status guards](backend/tool-input.ts)
- [Ordered storage and read fallback](backend/store.ts)
- [Pure board operations](backend/operations.ts)
