import type { MiniAppContext, MiniAppRegistration } from '@localixai/mini-app-sdk/backend'

import { ROUTE_PATH } from '../shared/resource'
import { createBoardSearchProvider } from './references'
import { createBoardRoutes } from './routes'
import { createBoardService } from './service'
import { createKanbanTools } from './tools'
import { createBoardWsFrames } from './ws-frames'

/**
 * The Kanban board: one passive task board per project, kept in that project's own folder.
 *
 * `register(ctx)` runs for the backend and again for each run's tools. Every load carries
 * `ctx.projectStorage`, so the tool and the routes resolve the same board; the store orders their
 * writes and announces them to every open view, whichever load made them (`store.ts`). The host
 * deletes a project's folder with the project, and its board with it.
 */
export function register(ctx: MiniAppContext): MiniAppRegistration {
  const storage = ctx.projectStorage
  const boards = createBoardService({
    resolveDir: async (userId, projectId) => {
      if (!storage) throw new Error('This host keeps no per-project mini app data.')
      return storage.resolveDataDir(userId, projectId)
    },
  })
  return {
    backend: [
      {
        id: 'kanban:backend',
        routeMount: { path: ROUTE_PATH, app: createBoardRoutes(boards) },
        wsFrames: createBoardWsFrames(boards),
        searchProvider: createBoardSearchProvider(boards),
      },
    ],
    tools: createKanbanTools(ctx, boards),
  }
}
