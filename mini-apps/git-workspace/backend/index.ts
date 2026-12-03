import type { MiniAppContext } from '@localixai/mini-app-sdk/backend'

import { createForgeService } from './source-control/forge/service'
import { createGithubForge } from './source-control/forge/gh'
import { createGitBackend } from './source-control/git/backend'
import { createBackendResolver } from './source-control/ports'
import { createRepoWorkspaceService } from './source-control/repos/service'
import { createSourceControlRoutes } from './source-control/routes'
import { createSourceControlService } from './source-control/service'

export async function register(ctx: MiniAppContext) {
  const workspaces = ctx.host?.workspaces
  // Native entrypoints are also invoked by generic tool inspection, where host services are
  // intentionally absent. This mini app has no context-free contributions, so stay inert there;
  // the backend host calls the same entrypoint with the workspace port during reconciliation.
  if (!workspaces) return { backend: [], tools: [] }

  // The project's working directory is the container scanned for repositories.
  const resolveScanRoot = async (
    userId: string,
    projectId: string | null,
  ): Promise<string | null> =>
    projectId ? await workspaces.resolveProjectDirectory(userId, projectId) : null

  const backend = createGitBackend()
  const repoWorkspace = createRepoWorkspaceService({ resolveScanRoot, backend })
  const resolveCwd = (userId: string, projectId: string | null, repoRoot?: string) =>
    repoWorkspace.resolveRepoCwd(userId, projectId, repoRoot)
  const sourceControl = createSourceControlService({
    resolveCwd,
    listRepoStatuses: (userId, projectId) => repoWorkspace.listRepoStatuses(userId, projectId),
    resolveBackend: createBackendResolver([backend]),
  })
  const forge = createForgeService({ resolveCwd, backend: createGithubForge() })

  return {
    backend: [
      {
        id: 'git-workspace:source-control',
        routeMount: {
          path: '/rpc/source-control',
          app: createSourceControlRoutes(sourceControl, forge),
        },
      },
    ],
    tools: [],
  }
}
