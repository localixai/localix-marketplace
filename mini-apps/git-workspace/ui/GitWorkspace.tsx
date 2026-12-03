import { SourceControlTab } from './source-control/ui/SourceControlTab'

/**
 * Mini-app-owned Git workspace body.
 */
export function GitWorkspace({ projectId }: { projectId: string | null }) {
  return <SourceControlTab projectId={projectId} />
}
