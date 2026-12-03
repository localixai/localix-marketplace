Read this when you give the agent its tools and guide, wake it from the screen, or search the app's own items.

# The agent side

## Contents

- Tools
- What a tool answers
- Permissions and effects
- `guide.md`
- Commands
- What the agent knows of the screen
- Handing the agent a moment: `askAgent`
- Understanding belongs to the agent; search is the app's
- No own chat

## Tools

The agent is the person's own (Claude Code, Codex or another ACP agent, run by localixd). Localix serves every enabled mini app's tools to it as one MCP server, `localix-studio`: a tool's `name` (prefixed by the app), its `description`, its `inputSchema` as JSON Schema and its `label` as the title. The tools are the only way the agent reaches the app.

One tool per thing the person can do on the screen, so the agent can do everything the person can. Name them `<snake>_<verb>` (`meal_log_add`, `budget_set_limit`), unique across mini apps.

```ts
export function createTools(ctx: MiniAppContext, meals: Meals) {
  return [
    ctx.defineTool({
      name: 'meal_log_add',
      label: 'Log a meal',
      description: 'Log one dish: its name and estimated kcal. Answers with today’s total.',
      // The shared input schema with descriptions added: never a looser copy.
      inputSchema: mealInputSchema.extend({
        name: mealInputSchema.shape.name.describe('The dish, as the person would name it.'),
        kcal: mealInputSchema.shape.kcal.describe('Estimated kcal for the portion shown.'),
      }),
      mutates: true,
      classify: () => ({ effect: 'host' }),
      async execute(_toolCallId, input) {
        const meal = await meals.add(input)
        return { content: `Logged ${meal.name}: ${meal.kcal} kcal.\n${describeDay(await meals.list())}` }
      },
    }),
  ]
}
```

| Field | Rule |
| --- | --- |
| `name`, `label` | `<snake>_<verb>`; a short label, the MCP tool's title |
| `description` | What it does and what it answers. When to use it belongs in `guide.md` |
| `inputSchema` | The shared schema with `.describe()` per field, so the agent sees the limits the collection keeps. Build it with `ctx.z` or the shared `zod` |
| `mutates` | `true` for a write |
| `execute(toolCallId, input, signal, onUpdate, context)` | `context.project.id` is the project the call runs in; act on that project's data, never another's |
| `behaviorHints` | `{ readOnlyHint, destructiveHint, idempotentHint, openWorldHint }`, passed on as MCP annotations; `{ idempotentHint: false }` when the same input changes state each time (a list of moves) |

Give the agent a read tool (`…_list` with ids) and a find tool (`…_find`, by meaning, see below) beside the writes.

A tool with several actions (`action: 'move' | 'resign'`) keeps the callable surface compact: use one tool with an `action` field and `classifyByAction({ move: { effect: 'session' }, view: { effect: 'read' } })`. `classifyByAction` on an input with no `action` field calls every use `external`. The agent's harness may call tools side by side: a write that must not race another keeps its own order (`openJsonStore`'s `update`, a collection's writes).

## What a tool answers

Answer with **what changed and where things stand** (today's total, what is left), so the agent can tell the person in one line.

| Case | Report |
| --- | --- |
| The input was wrong and nothing happened | `{ content, isError: true }` |
| An id is unknown | `isError` with where to find ids ("Read meal_log_list for the ids.") |
| A batch whose later step is refused after earlier steps changed state | Success: what the earlier steps did, then which step was not run and why |
| A step the model could not predict (a random tile, a sunk ship) | Skip it or stop the batch there; do not fail the call |
| Control passes to someone else mid-batch (a new game the person opened) | Stop the batch and report success |
| A lookup that finds nothing | A plain answer, not an error |
| The screen shows the result already (a move on a board) | Say in the content that no reply is needed: a tool cannot end the agent's turn |

`isError` shows in the transcript as a failed call; keep it for a call that did nothing because the model got it wrong. `contentParts` adds images (`{ type: 'image', data, mediaType }`) beside the text. A tool that produced something to look at offers it with `ctx.ui.offer({ uri, label })` as `details`; the agent gives the person that link.

## Permissions and effects

`mutates`, `classify` and `behaviorHints` become the MCP tool's annotations (`readOnlyHint`, `destructiveHint`, …); the agent's harness decides from them whether to ask the person.

| `effect` | For |
| --- | --- |
| `read` | observes; changes nothing |
| `view` | ephemeral UI: a camera move, a chart drawing |
| `session` | the app's own state in this project: a board card, a game move |
| `files` | files on disk |
| `host` | the app's own durable data beyond one project |
| `external` | a process, the network, a message, money; also the answer for an unknown call |

Add `irreversible: true` for a delete. A tool that declares neither `classify` nor `mutates` is `external`. Secrets go through the vault (`ctx.host.resolveSecret`), never `config` defaults; no network call the guide does not mention. Use `safeFetch`/`resolveExecutable` + `toolEnv()` for outbound work.

## `guide.md`

The MCP server's instructions list each enabled app in one line (its manifest `description`); the agent reads an app's guide with the `mini_app_guide` tool before it first uses the app. A tool's description says what it does; the guide says **when** to use it and **what to tell the person**.

```markdown
_Use: Keep the person's meals and answer what they ate. Use when they send a meal photo, say what
they ate, or ask about totals; not for recipes or nutrition advice._

# Log a meal

- A photo or a sentence: read it, then call `meal_log_add` once per dish with a short `name` and
  your best `kcal`. Estimate from the portion; do not ask unless nothing is visible.
- A correction ("that was two eggs"): find the id with `meal_log_list`, then `meal_log_update`.

Each tool answers with today's total. Tell the person what changed in one line, not the list.

# Answer about the day

Read the day with `meal_log_list` before you answer: you do not see the Meals tab.
```

Rules:

- The first line is `_Use: … Use when …; not for …_`: the trigger and the exclusion.
- Name every tool, say what to extract for each, and what to tell the person after. One name per thing across the screen, the tools and the guide.
- Say what the agent must not do (never remove an item the person did not name).
- Long material goes in pages under `guide/<page>.md`; the guide links them.
- Name no tool that does not exist. Tests may check the guide against the registered tool names.

## Commands

A command is a macro the person runs as a slash command in the agent's chat. Declare it in `mini-app.json` (see `manifest.md`) as `{ description, prompt }`, with a `prompt` that names the tool. Studio's MCP server serves it to the person's harness as an MCP prompt `<app>__<command>` with one optional argument, `arguments` (in Claude Code: `/mcp__localix-studio__<app>__<command> <what you type>`); the host replaces `${arguments}` in the `prompt` with what the person typed:

```json
"commands": {
  "log": {
    "description": "Log a meal",
    "prompt": "Log this meal with meal_log_add: ${arguments}"
  }
}
```

Use a command for a recurring request the person types often ("plan my week", "adapt this lesson"). It carries free text only, so a bounded choice is for the agent to ask, not for the command to offer, and the prompt names the tools the agent needs rather than switching them on.

## What the agent knows of the screen

Nothing it does not read with a tool. A screen cannot attach what it shows to the person's message (the chat takes files only), so "this one" means something only if a tool can answer it:

- Answer with the same shared function the screen draws from (`describeDay(items)`), so the tool and the screen never disagree.
- Give the read tool what the person is looking at when it matters: the selected item's id is state the backend can keep (a `selected` field the screen writes), not something the agent sees.
- `agentContext` on a work item (`ui/register.tsx`) is metadata: what the surface is, its tools, one to three next steps. Write it so it holds when the agent has never seen the tab.

```tsx
agentContext: {
  description: 'Meals: today’s meals, each with its id.',
  tools: ['meal_log_add', 'meal_log_list', 'meal_log_update', 'meal_log_remove'],
  nextSteps: ['To change a meal, read its id with meal_log_list, then call meal_log_update.'],
},
```

## Handing the agent a moment: `askAgent`

When something happens that the agent should act on (a button that needs judgment, a watched value crossing a line, the person's move in a game), the route hands the moment to the chat open in that project:

```ts
routes.post('/ask', validated('json', z.object({ question: z.string() })), async (c) => {
  if (!c.env.projectId) return c.json({ error: 'Open this in a project.' }, 400)
  const outcome = await askAgent(ctx, {
    userId: c.env.userId,
    projectId: c.env.projectId,
    message: `The person asked from the screen: ${c.req.valid('json').question}`,
    tools: ['meal_log_add'],
    key: 'ask',
  })
  return c.json(outcome)
})
```

The screen sends `?projectId=` from `useWorkItemProjectId()` (`@localixai/mini-app-sdk/ui/work-item-project`) and registers its work item with `scope: 'project'`; the host resolves it into `c.env.projectId`, `''` outside a project.

| Rule | Why |
| --- | --- |
| Never from your own tool | the agent's call would wake the agent, whose next call would wake it again |
| `message` is 1 to 2000 characters; `tools` at most 6, only this app's | the host refuses a request that breaks the contract |
| `key` (letters, digits, `.:_-`, up to 120) makes a double click one delivery | it joins a wake still waiting; after the turn ran the same key is new |
| Read the outcome: `delivered`, `missed` (no chat open in the project), `refused`, `failed` | `delivered` means admitted, not answered. Show the person what happened on `missed` or `failed`; no automatic retry |
| Call it from a route | it answers `missed` when the load cannot wake a chat (a run's tool load has no `ctx.host`) |

The agent answers with the tools you named. For a game, the turn table (`createTurnTable`, `askAgentForTurn`) does this for a board per project, and `tableAnswer` answers its routes with `TableRef` (`{ userId, projectId }`); see `examples/game/`.

## Understanding belongs to the agent; search is the app's

A mini app keeps state and shows it; it has no model of its own, and neither does the host. Anything that needs understanding (which column a card belongs in, whether a typed answer means the same, the other side's move in a game) is the chat agent's: in a tool, take the agent's pick as the tool's input; for an event no agent sees (a click, a timer), wake it with `askAgent` from a route and let it answer through your tools. Keep a deterministic path for when no chat is open: `askAgent` answers `missed`, and the app goes on without the answer (the person decides, or the item stays where it is).

Search over the app's own items, free, on this computer:

- A collection's `search(item)` and `collection.search(text)`: the find tool.
- The semantic index: `registerSource({ collection, label, version, scan, read })` to index items that are not a collection, `changed(collection, ids)`, `query`, `embed`, `rank(query, [{ key, text }], { task })`, `status()`. `embed` and `rank` return `null` until ready. Read it as `ctx.semantic ?? ctx.host?.semantic`: newer hosts give `ctx.semantic` to every load, a tool's too; older ones only `ctx.host.semantic` on the boot load. Register sources from the boot load only (`ctx.host` is set there). Always keep a non-semantic path.

Say in the find tool's description that it is empty while search is not ready, and have it tell the agent to list instead.

Report a standing problem a person must fix with `ctx.reportProblem?.({ message, detail?, source? })`, not `ctx.log`. There are no hooks into the agent's run and no prompt context providers: the agent is not Localix's to hook, and it learns the app from its guide and its tools.

## No own chat

The Localix chat is the conversation. Do not add a message list, a prompt box that calls a model, a transcript or an API key to the app. To talk to the agent: tools for it to call, a guide that says when, and `askAgent` from a route for events. A game against the agent is the person's move in the app, a wake, and the agent's reply through the game's tool (`examples/game/`).
