import { lazy, Suspense } from 'react'
import { Network } from 'lucide-react'
import type { MiniAppUiHost } from '@localixai/mini-app-sdk/ui'
import { LoadingHint } from '@localixai/kit/empty-hint'
import { GRAPH_KIND, GRAPH_URI } from '../shared/resource'

const Workspace = lazy(() =>
  import('./Workspace').then((module) => ({ default: module.Workspace })),
)

function GraphBody({ visible }: { visible: boolean }) {
  return (
    <Suspense fallback={<LoadingHint>Opening Code Graph…</LoadingHint>}>
      <Workspace active={visible} />
    </Suspense>
  )
}

const registeredHosts = new WeakSet<MiniAppUiHost>()

/**
 * One map PER PROJECT (`scope: 'project'`): the map is of that project's code. The agent drives
 * the same map through `code_graph_show` and reads what the person is looking at through
 * `code_graph_view`.
 */
export function registerUi(host: MiniAppUiHost): void {
  if (registeredHosts.has(host)) return
  registeredHosts.add(host)
  host.workItems.register({
    kind: GRAPH_KIND,
    Component: GraphBody,
    Icon: Network,
    restorable: true,
    scope: 'project',
    agentContext: {
      description:
        "A map of this project's code: directories, files and symbols with their imports, calls and inheritance. code_graph_view with kind: inspect reads the level on screen and the selected node with its ids.",
      tools: [
        'code_graph_overview',
        'code_graph_search',
        'code_graph_node',
        'code_graph_impact',
        'code_graph_path',
        'code_graph_show',
        'code_graph_view',
      ],
      nextSteps: [
        'Read what the user is looking at with code_graph_view (inspect); use the ids it lists with the code_graph tools.',
        'Answer "who uses / what breaks" with code_graph_node and code_graph_impact before reading files.',
        'When walking the user through code, point the map at it with code_graph_show.',
      ],
    },
  })
  host.railViewlets.register({
    kind: GRAPH_KIND,
    title: 'Code Graph',
    label: 'Code Graph — map of the project’s code',
    defaultArea: 'overflow',
    keywords: [
      'code',
      'graph',
      'map',
      'architecture',
      'dependencies',
      'imports',
      'calls',
      'impact',
    ],
    Icon: Network,
  })
  host.anchors.register({
    id: 'code-graph:anchor',
    namespaces: ['code-graph'],
    icons: { graph: Network },
    // The map URI opens the map of the project the link is followed from.
    resolve: (uri) =>
      uri === GRAPH_URI
        ? { kind: 'work-item', workKind: GRAPH_KIND, id: GRAPH_KIND, title: 'Code Graph' }
        : null,
  })
}
