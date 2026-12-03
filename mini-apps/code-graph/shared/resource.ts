import { localixResourceUri } from '@localixai/mini-app-sdk/navigation'

/** The router's mount path: `/rpc/<mini app name>`, so it is this mini app's own. */
export const ROUTE_PATH = '/rpc/code-graph'

/**
 * The map's work item: one per project (`scope: 'project'`), because the map is of that project's
 * code. Two projects each see their own.
 */
export const GRAPH_KIND = 'code-graph:graph'

/** The map of the project the link is followed from; a tool offers THIS to open it. */
export const GRAPH_URI = localixResourceUri('code-graph', ['graph'])
