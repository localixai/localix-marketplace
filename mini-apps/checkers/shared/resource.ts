import { localixResourceUri, parseLocalixUri } from '@localixai/mini-app-sdk/navigation'

/** The router's mount path: `/rpc/<mini app name>`, so it is this mini app's own. */
export const ROUTE_PATH = '/rpc/checkers'

/**
 * The board. The new-game tool offers it; the host opens it in the project it is followed from,
 * and every project has its own board, so the URI names no project.
 */
export const GAME_URI = localixResourceUri('checkers', ['game'])

/** Whether `uri` is this game's board; any other URI is left to other anchors. */
export function isGameUri(uri: string): boolean {
  const parsed = parseLocalixUri(uri)
  return parsed?.primitive === 'resource' && parsed.breadcrumbs.join('/') === 'checkers/game'
}

/** The board's work item: one per project (`scope: 'project'`). */
export const GAME_KIND = 'checkers:game'
