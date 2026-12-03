import type { MiniAppContext, MiniAppRegistration } from '@localixai/mini-app-sdk/backend'

import { ROUTE_PATH } from '../shared/resource'
import { createGameService } from './game-service'
import { createGameRoutes } from './routes'
import { createJsonStoreFeed } from '@localixai/mini-app-sdk/backend'
import { createGameTools } from './tools'

/**
 * Rock Paper Scissors: a table per project in the workbench, and the agent working in it as the
 * opponent.
 *
 * `register(ctx)` runs more than once — for the backend, and again for each run's tools — and only
 * the backend load carries `ctx.host`. That is the right split rather than a limitation: the ROUTES
 * are where a person acts, and only a person's action asks the agent for a move, so only they need
 * `wake`. Both loads carry `ctx.projectStorage`, so the tools and the routes reach
 * the same table: the one in the project's own folder.
 */
export function register(ctx: MiniAppContext): MiniAppRegistration {
  const storage = ctx.projectStorage
  const games = createGameService({
    ...(storage ? { resolveDir: (...args) => storage.resolveDataDir(...args) } : {}),
    ...(ctx.host?.wake ? { wake: ctx.host.wake } : {}),
  })
  // The open table hears every write to its project’s game — the agent’s move included — instead of
  // polling for it. The folder is the host's, resolved with the socket's own user.
  const feed = createJsonStoreFeed({
    watchPath: ctx.watchPath ?? ctx.host?.watchPath,
    miniApp: 'rock-paper-scissors',
    resolveDir: async (userId, projectId) =>
      projectId && storage ? storage.resolveDataDir(userId, projectId) : null,
  })
  return {
    backend: [
      {
        id: 'rock-paper-scissors:backend',
        routeMount: { path: ROUTE_PATH, app: createGameRoutes(games) },
        wsFrames: feed.wsFrames,
        onShutdown: feed.onShutdown,
      },
    ],
    tools: createGameTools(ctx, games),
  }
}
