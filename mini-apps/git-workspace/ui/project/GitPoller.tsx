import type { ProjectSurfaceProps } from '@localixai/mini-app-sdk/ui'
import { useGitPoller } from '../source-control/model/useGitPoller'

/**
 * The source-control poller for ONE project — the project it is mounted for, never "the active
 * one". Every place that mounts it names its project: the `workspace.background` surface (the host
 * passes the project whose workspace is shown) and the Git workspace tab (its own project, while
 * visible).
 */
export function GitPoller({ projectId }: { projectId: ProjectSurfaceProps['projectId'] | null }) {
  useGitPoller(projectId)
  return null
}
