import type { MiniAppContext, MiniAppRegistration } from '@localixai/mini-app-sdk/backend'
import { createResumeService } from './service'
import { createResumeRoutes } from './routes'
import { createResumeTool } from './tool'

/**
 * Resumes: files under the project's `.localix/resumes`, edited in the workbench through the
 * routes and by the agent through its one tool. The agent reads a resume with that tool.
 */
export function register(ctx: MiniAppContext): MiniAppRegistration {
  return {
    backend: [
      {
        id: 'resume:backend',
        routeMount: { path: '/rpc/resume', app: createResumeRoutes(createResumeService) },
      },
    ],
    tools: [createResumeTool(ctx, createResumeService(ctx.cwd))],
  }
}
