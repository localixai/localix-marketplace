import {
  createJsonStoreFeed,
  type MiniAppContext,
  type MiniAppRegistration,
} from '@localixai/mini-app-sdk/backend'

import { APP } from '../shared/game'
import { ROUTE_PATH } from '../shared/resource'
import { createGameService } from './game-service'
import { createGameRoutes } from './routes'
import { createGameTools } from './tools'

/**
 * Connect Four: one board per project in the workbench, and the agent working in it as the other
 * side.
 *
 * `register(ctx)` runs more than once: for the backend, and again for each run's tools. Only the
 * backend load carries `ctx.host`. That split is deliberate: the ROUTES are where a person acts,
 * and only a person's move wakes the agent for one, so only they need `wake`.
 * Both loads carry `ctx.projectStorage`, so tools and routes reach the same board, the one in the
 * project's own folder. No module state: the game lives in that folder.
 *
 * This app has no collection, so it does not use `createMiniApp`: the table is one document per
 * project, and the feed below is what lets an open board hear the agent's move instead of polling.
 */
export function register(ctx: MiniAppContext): MiniAppRegistration {
  const storage = ctx.projectStorage
  const games = createGameService({
    ...(storage ? { resolveDir: (...args) => storage.resolveDataDir(...args) } : {}),
    ...(ctx.host?.wake ? { wake: ctx.host.wake } : {}),
  })
  // Every write to a project's game nudges the boards following that project. The nudge names the
  // project, never the state: the board re-reads through its route.
  const feed = createJsonStoreFeed({
    watchPath: ctx.watchPath ?? ctx.host?.watchPath,
    miniApp: APP,
    resolveDir: async (userId, projectId) =>
      projectId && storage ? storage.resolveDataDir(userId, projectId) : null,
  })
  return {
    backend: [
      {
        id: `${APP}:backend`,
        routeMount: { path: ROUTE_PATH, app: createGameRoutes(games) },
        wsFrames: feed.wsFrames,
        onShutdown: feed.onShutdown,
      },
    ],
    tools: createGameTools(ctx, games),
  }
}
