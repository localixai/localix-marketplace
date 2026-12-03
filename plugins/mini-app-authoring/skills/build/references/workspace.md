Read this when the app should reach beyond its own tab: a strip in the project's breadcrumb, a background watcher, file editors, actions on chat content, terminals, links, or when you need to look at the app running.

# Workspace integration points

## Contents

- The catalogue
- What the agent sees
- Project surfaces: `breadcrumb.trailing` and `workspace.background`
- Content actions and comment actions
- File editors, formats and associations
- File tree decorations, editor enhancers, diff slots
- Search and anchors
- Terminal, files, diffs and links
- Toasts, problems and prerequisites
- Looking at the app
- The Mac app

Every registration is in `ui/register.tsx` (`host.<registry>.register(…)`) or in the backend's `backend` field. Ids are `<app>:<name>`. A registration disappears when the app is disabled. The workbench is scoped by **project**: every surface below is given the `projectId` it acts for. `examples/workspace/` shows several together.

## The catalogue

| Point | Registration | Adds | Real app |
| --- | --- | --- | --- |
| Project surface | `host.projectSurfaces.register({ surface })` | a component per open project: `breadcrumb.trailing` or `workspace.background` | git-workspace |
| Content action | `host.actions?.register` | a button on chat content (code, image, table…) | project-space |
| Comment action | `host.commentActions.register` | a button beside **Send** on review comments | kanban |
| File editor | `host.fileEditors.register` + `fileFormats` + manifest `fileAssociations` | a viewer/editor for a file type | documents, devops, database |
| File icon | `host.fileIcons.register(name, { body })` | an icon for an exact file name | devops |
| File tree decoration | `host.fileTreeDecorations.register` | per-path badges in the file tree | git-workspace |
| Editor enhancer | `host.fileEditorEnhancers.register` | extra chrome inside the file editor | git-workspace |
| Diff slot | `host.workItemSlots.register({ slot })` | a component in a host-laid-out diff | git-workspace |
| Search | `backend.searchProvider` + `host.search` | results in global search | kanban, devops |
| Anchor | `host.anchors` (+ `host.resourceRefIcons` for its glyph) | a `localix://resource/<app>/…` URI that opens the app's tab | every game |
| Terminal | `miniAppTerminal.spawnCommand / paste / openJob / openPanel` | a command in the project's terminal | devops |
| Open file/diff | `miniAppWorkspace.openFile / openDiff / openWorkItem` | a host tab | git-workspace, reader |
| External link | `ExternalAnchor`, `miniAppExternal.open` | a link out, with the host's confirmation | project-space, reader |
| Status item | `host.statusItems.register` | a titlebar or status-bar control (`screens.md`) | git-workspace, documents |

## What the agent sees

The chat is the shared chat of Localix Code over localixd, and the agent is the person's own (Claude Code, Codex or another ACP agent). It reaches a mini app **only through the app's tools**, served to it over MCP. It does not see a tab, a strip or a draft on screen, and nothing the screen does attaches context to a message: the chat takes files only. So:

- Everything the agent needs to read is a tool's answer (`agent.md`). If the screen shows something the agent should be able to talk about, give a tool that returns it.
- A tool's result can carry `details: ctx.ui.offer({ uri, label })`: a link the person follows to the app's tab, resolved by an anchor.
- To start the agent on something the person did on screen (a move, a click, a timer), wake the project's chat with `askAgent` (`agent.md`).

## Project surfaces: `breadcrumb.trailing` and `workspace.background`

```tsx
host.projectSurfaces.register({ surface: 'breadcrumb.trailing', Component: RequestsBadge })
// Component receives { projectId }: mounted for as long as that project stays open
```

| Surface | Mounted | Use |
| --- | --- | --- |
| `breadcrumb.trailing` | after the project's breadcrumb | a small live badge: a count, a state |
| `workspace.background` | render-null, for the life of the open project | a watcher that keeps a store fresh |

Every contribution renders, once per open project: render `null` when there is nothing to show, act for the `projectId` you are given (there is no other), and keep a background watcher on `workspace.background`, not on a rail viewlet's `Mount`, which knows no project.

## Content actions and comment actions

```tsx
host.actions?.register({
  id: 'my-app:save-code',
  label: 'Save code',
  title: 'Save this code to my app',
  Icon: Save,
  when: ({ surface, target }) => surface === 'chat.content' && target.kind === 'code', // sync, no I/O
  subscribe: (context, onChange) => store.subscribe(onChange), // when eligibility depends on live state
  run: async ({ projectId, target }) => { await save(projectId, target); return { message: 'Saved' } },
})
```

`actions` is optional on older hosts, hence `?.`. `target.kind` is `image`, `markdown` (with `block`), `visualization`, `code`, `file`, `link` or `table`. `when` runs often and again before `run`: keep it cheap, share reads. The owning `projectId` comes with the target; never substitute another. Throw to report a failure; a returned `{ message }` is shown.

```tsx
host.commentActions.register({
  id: 'kanban:task', label: 'Task', title: 'Create a board task from these comments', Icon: SquareKanban,
  run: async (batch) => (await import('./comment-action')).addCommentsToBoard(batch), // { projectId, title, summary, files }
})
```

Comments clear only after `run` resolves.

## File editors, formats and associations

Three layers, used together for a file type the app owns:

```tsx
host.fileFormats.register({ pdf: { contentType: 'application/pdf', viewer: 'pdf', openExternally: true } })
host.fileEditors.register({
  id: 'documents:pdf', label: 'PDF viewer',
  match: (path) => path.toLowerCase().endsWith('.pdf'),
  Component: PdfEditorBody,   // props: { projectId, path, line?, mediaId?, … }
  acceptsMedia: true,         // a dropped upload with no path routes by name, via its media id
  preferred: true,            // opens here; other editors stay under "Open with…"
})
host.fileIcons.register('dockerfile', { body: '<path d="…"/>' }) // trusted SVG, exact file name
```

and in `mini-app.json`: `"fileAssociations": [{ "ext": ["pdf"], "name": "PDF Document", "role": "Viewer", "rank": "Alternate" }]` (see `manifest.md`). Declare every kind the UI opens: when someone opens a file nothing they have opens, the Store offers the app. Rank `None` opens without being offered. Read a file with `miniAppFiles.read(projectId, path)`; `miniAppFiles.announceReloaded(paths)` exists to tell the host paths changed under it (its effect is unverified). Open a path in the app's editor from its own tab with `miniAppWorkspace.openFile({ projectId, path, line })`.

## File tree decorations, editor enhancers, diff slots

```tsx
host.fileTreeDecorations.register({ id: 'git-workspace:file-tree', useIndex: useGitFileTreeDecorations })
host.fileEditorEnhancers.register({ id: 'git-workspace:history', match: () => true, Component: GitFileEnhancer })
host.workItemSlots.register({ slot: 'diff.interactive', Component: InteractiveDiffSlot })
```

`useIndex(projectId)` returns `{ decorationFor(path), directoryHasDecorations(path) }`, indexed once per project: do no work per render. A slot is a named hole in a host surface (`diff.interactive`, `diff.provenance`); the host owns the vocabulary, an unknown slot renders nothing and the first contribution wins.

## Search and anchors

An item is addressable by a `localix://resource/<app>/…` URI (`localixResourceUri` from `@localixai/mini-app-sdk/navigation`). A tool offers it, a search hit names it, and an anchor opens it.

```ts
// backend: app.registration({ backend: { searchProvider } })
const searchProvider: SearchProvider = {
  id: 'kanban:tasks', title: 'Tasks', tier: 'eager', icon: 'kanban',
  async search(userId, query) { return hits },             // MUST resolve: [] or { hits, problem }
}
```

```tsx
// ui: how the URI opens, what the search domain is called, which glyph a node gets
host.anchors.register({
  id: 'kanban:board-anchor', namespaces: ['kanban'], icons: { kanban: SquareKanban },
  resolve: (uri) => parseUri(uri) ? { kind: 'work-item', workKind: BOARD_KIND, id: BOARD_KIND, title: 'Board' } : null,
})
host.search.register({ id: 'kanban:tasks', scope: { label: 'Tasks', prefix: 'task', icon: 'kanban' }, icons: { kanban: SquareKanban } })
host.resourceRefIcons.register({ kanban: SquareKanban })
```

A project-scoped work item opens in the project the link is followed from, so a URI names no project. A search provider is `lazy` when it shells out or needs a live connection, and reports `{ hits, problem }` when its results are incomplete (a stopped daemon is not "no matches").

## Terminal, files, diffs and links

```ts
await miniAppTerminal.spawnCommand({ command: 'docker logs -f web', projectId, title: 'web logs' }) // → { terminalId }
miniAppTerminal.paste({ command, projectId })        // typed for review, not run
miniAppTerminal.openJob({ projectId, terminalId }); miniAppTerminal.openPanel(projectId)
miniAppWorkspace.openFile({ projectId, path, line })
miniAppWorkspace.openDiff({ projectId, path, diff, title })   // diff: a unified diff string
miniAppExternal.open(url)       // the host's browser; pass true as 2nd arg for the system browser (OAuth)
```

`spawnCommand` runs in the project's terminal under the person's permissions: the command is the person's click, never something built from model text without showing it. Also on `ui/runtime`: `miniAppFiles` (`pickFiles`, `read`, `download`, `saveBlob`, `watchWorkspace`), `miniAppClipboard.writeText`, `miniAppSecrets`, `miniAppProjects`. `linksInText` (`@localixai/kit/context-links`) finds links in pasted text.

## Toasts, problems and prerequisites

- `toast.success|info|warning|error(…)` from `@localixai/mini-app-sdk/ui` for a notice; `ActionFeedback` for a short answer beside the control; a failure is never `toast.info`.
- A failure of a read is a problem, not a sentence: `useProblemReport(report, { scope })` (call it unconditionally in the component that owns the failure, with `null` when healthy) returns props for `ProblemLine` (a surface that still shows something) or `ProblemState` (the failure is the whole pane). Put engine output in `Problem.detail`, never in the headline.
- A missing or stopped external program is a `Prerequisite` (`@localixai/mini-app-sdk/prerequisite`): `missing` (an `installUrl`, HTTPS), `stopped` or `signed-out` (a single-line `command` pasted into the project's terminal). Backend: `isMissingExecutable(err)`, `resolveExecutable(name)`, `env: toolEnv()` for spawned tools, `defineTypedError(…, { prerequisite })`. UI: `prerequisiteProblem(prerequisite, { code, detail, request })` and `usePrerequisiteRecovery(prerequisite)`. Recovery does not retry for the person: retry after, then clear the report. Real use: devops (Docker), git-workspace.

## Looking at the app

The checks do not see the page, and the agent has no tool that drives a mini app's tab: the native UI runs inside Localix, outside the agent's reach. Test what the screen does with DOM tests (`testing.md`), read the app's state through its own tools, and ask the person to open the tab after `mini-app install` (the app is swapped in place) and say what they see. Say plainly that visual checks were not run by you.

## The Mac app

A mini app with a rail viewlet can run as its own Mac app (Dock icon, window, one project of its own); the person chooses it (**Install _Name_ as App** on its tab, rail button or in the command palette). Nothing becomes an app on its own, and it needs the app's `icon` and a rail viewlet (`screenUi` provides one). Design for it: the main screen works beside the conversation, and a project-scoped app suits it. Nothing in the code differs.
