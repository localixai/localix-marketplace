import { createStoreChangeFeed } from '@localixai/mini-app-sdk/backend'
import type { MiniAppContext, MiniAppRegistration } from '@localixai/mini-app-sdk/backend'

import { createLearningRoutes } from './routes'
import { LearningService } from './service'
import { LearningTutor } from './tutor'
import { createLearningCourseTool } from './tool'

export function register(ctx: MiniAppContext): MiniAppRegistration {
  const storage = ctx.projectStorage ?? ctx.host?.projectStorage
  const service = new LearningService(async (userId, projectId) => {
    if (!storage) throw new Error('Project storage is unavailable')
    return storage.resolveDataDir(userId, projectId)
  })
  const tutor = new LearningTutor(service, ctx.host?.wake)
  const feed = createStoreChangeFeed({
    miniApp: 'learning',
    watchPath: ctx.watchPath ?? ctx.host?.watchPath,
    resolveDir: async (userId, projectId) =>
      projectId && storage ? storage.resolveDataDir(userId, projectId) : null,
    subscribeWrites: () => () => {},
  })
  return {
    backend: [
      {
        id: 'learning:backend',
        wsFrames: feed.wsFrames,
        onShutdown: feed.onShutdown,
        routeMount: {
          path: '/rpc/learning',
          app: createLearningRoutes(service, tutor),
        },
      },
    ],
    tools: [createLearningCourseTool(ctx, service, tutor)],
  }
}
