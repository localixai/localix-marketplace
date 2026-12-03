# Example Workspace

A worked example of a mini app that lives **inside** Localix's own surfaces instead of drawing a screen
of its own: a file editor, a badge after the project's breadcrumb, a content action on code blocks,
and buttons into the workspace and the terminal. The domain is small on purpose: HTTP requests, in
`.http` files and saved to a project.

## Copy from it when

Your app should appear where the person already is: they open a file of a kind it owns, see a live
count beside the project's name, or save something from a code block the host shows. For a screen
with a tab, start from the template instead. The agent sees none of these surfaces: it reaches the
app through its tools alone, served to it over MCP.

## What to read, in order

1. `.localix-mini-app/mini-app.json`: `fileAssociations` says which files the Store offers this app for.
2. `shared/http.ts`: the `.http` format as pure functions (parse, curl); every surface uses them.
3. `shared/model.ts`: the saved request, its schemas without defaults, and what the agent is told.
4. `backend/requests.ts`: a collection kept per project (`scope: 'project'`).
5. `backend/tools.ts`: tools that act on the project the call runs in (`context.project.id`).
6. `backend/index.ts`: `createMiniApp(...).registration`.
7. `ui/register.tsx`: every host registration in one place, once per host.
8. `ui/HttpFileTab.tsx`, `ui/RequestPanel.tsx`, `ui/useFileRequests.ts`: the editor, built on the
   host's `FileTab` with a docked panel, reading the file as it changes on disk.
9. `ui/terminal.ts`: running a command in the project's terminal (`miniAppTerminal.spawnCommand`).
10. `ui/RequestsBadge.tsx`: a `breadcrumb.trailing` project surface with a live count and a popover
    that runs each request.
11. `ui/saveAction.ts`: a contextual action on a code block (`host.actions`).
12. `backend/index.test.ts`, `ui/register.test.tsx`, `ui/surfaces.dom.test.tsx`: one test per thing
    a person, the agent or the host does.
