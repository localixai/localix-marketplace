import type { MiniAppContext, MiniAppRegistration } from '@localixai/mini-app-sdk/backend'
import { createJsonStoreFeed } from '@localixai/mini-app-sdk/backend'

import { ROUTE_PATH } from '../shared/resource'
import { createGameService } from './game-service'
import { createGameRoutes } from './routes'
import { createGameTools } from './tools'

/**
 * Snake: a board per project in the workbench, steered by the person; the chat agent reads it with
 * its tool. `register(ctx)` runs more than once — for the backend, and again for each run's tools.
 */
export function register(ctx: MiniAppContext): MiniAppRegistration {
  const storage = ctx.projectStorage
  const games = createGameService({
    ...(storage ? { resolveDir: (...args) => storage.resolveDataDir(...args) } : {}),
  })
  // The open board hears every write to its project's game — a save from another tab included.
  const feed = createJsonStoreFeed({
    watchPath: ctx.watchPath ?? ctx.host?.watchPath,
    miniApp: 'snake',
    resolveDir: async (userId, projectId) =>
      projectId && storage ? storage.resolveDataDir(userId, projectId) : null,
  })
  return {
    backend: [
      {
        id: 'snake:backend',
        routeMount: { path: ROUTE_PATH, app: createGameRoutes(games) },
        wsFrames: feed.wsFrames,
        onShutdown: feed.onShutdown,
      },
    ],
    tools: createGameTools(ctx, games),
  }
}
