import { lazy, Suspense } from 'react'
import { LayoutDashboard } from 'lucide-react'
import {
  ActionSurfaceProvider,
  type MiniAppUiHost,
  type UiAnchorWorkItem,
} from '@localixai/mini-app-sdk/ui'
import { LoadingHint } from '@localixai/kit/empty-hint'
import {
  BOARD_FILE,
  parseSpaceUri,
  SPACE_KIND,
  SPACE_TITLE,
  SPACE_TOOLS,
} from '../shared/resource'
import { needsContent, subscribeContent } from './contentEligibility'

const SpaceWorkspace = lazy(() =>
  import('./SpaceWorkspace').then((module) => ({ default: module.SpaceWorkspace })),
)

function SpaceBody() {
  return (
    <ActionSurfaceProvider surface="board.element">
      <Suspense fallback={<LoadingHint>Opening the board…</LoadingHint>}>
        <SpaceWorkspace />
      </Suspense>
    </ActionSurfaceProvider>
  )
}

/** What a board URI opens: the board tab, in the project the link was followed from. */
function resolveSpaceAnchor(uri: string): UiAnchorWorkItem | null {
  if (!parseSpaceUri(uri)) return null
  return { kind: 'work-item', workKind: SPACE_KIND, id: SPACE_KIND, title: SPACE_TITLE }
}

const registeredHosts = new WeakSet<MiniAppUiHost>()

/**
 * One board per PROJECT (`scope: 'project'`): the tab opened in a project shows that project's
 * board, and a tab of another project shows that one's.
 */
export function registerUi(host: MiniAppUiHost): void {
  if (registeredHosts.has(host)) return
  registeredHosts.add(host)
  host.actions?.register({
    id: 'project-space:add-content',
    label: 'Project Space',
    title: 'Add to Project Space',
    Icon: LayoutDashboard,
    when: needsContent,
    subscribe: subscribeContent,
    run: async (context) => (await import('./content-action')).addContentToSpace(context),
  })

  host.workItems.register({
    kind: SPACE_KIND,
    Component: SpaceBody,
    Icon: LayoutDashboard,
    restorable: true,
    scope: 'project',
    agentContext: {
      description: `The project’s spatial board (Project Space): notes, shapes, frames, sequence diagrams, code snippets and connectors beside live references to the project’s files, folders, images and documents. It is kept in the project at ${BOARD_FILE} and edited by the user and you.`,
      tools: [SPACE_TOOLS.read, SPACE_TOOLS.apply, SPACE_TOOLS.view],
      nextSteps: [
        `Read the board with ${SPACE_TOOLS.read} before you change it; narrow a large one with frame or query, and read what the person selected with selected.`,
        `Change it with ${SPACE_TOOLS.apply}: a batch of create/update/delete/connect operations, each applied on its own.`,
        'Lay elements out with arrange, align and distribute instead of computing coordinates; group what belongs together.',
        `Show the person something with ${SPACE_TOOLS.view} (focus ids, an area, fit, zoom, pan); it answers with what is now in view.`,
        'To see the board as a picture, open browser with url "mini-app:project-space" and take a screenshot; it has no http address.',
        'Put a file of the project on the board as a file element by its path — never paste its content into a note.',
      ],
    },
  })
  host.railViewlets.register({
    kind: SPACE_KIND,
    title: SPACE_TITLE,
    label: 'Project Space — this project’s board',
    defaultArea: 'bar',
    keywords: ['space', 'whiteboard', 'canvas', 'board', 'diagram', 'notes'],
    Icon: LayoutDashboard,
  })
  host.anchors.register({
    id: 'project-space:anchor',
    namespaces: ['project-space'],
    icons: { 'project-space': LayoutDashboard },
    resolve: resolveSpaceAnchor,
  })
}
