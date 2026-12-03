import { lazy, Suspense } from 'react'
import { GitBranch } from 'lucide-react'

import type { WorkItemLike, MiniAppUiHost } from '@localixai/mini-app-sdk/ui'
import { useWorkItemProjectId } from '@localixai/mini-app-sdk/ui/work-item-project'
import { LoadingHint } from '@localixai/kit/empty-hint'
import type { LineStageMode } from '../backend/source-control/contracts'
import { DiffStagingView } from './source-control/ui/DiffStagingView'
import {
  CommitProvenanceHeader,
  type CommitProvenance,
} from './source-control/ui/CommitProvenanceHeader'
import { GitPoller } from './project/GitPoller'
import { useGitBranchStatusItem } from './project/statusItems'
import { GitFileEnhancer } from './editor/GitFileEnhancer'
import { GIT_WORKSPACE_KIND } from './workItemKinds'
import { useGitFileTreeDecorations } from './editor/useFileTreeDecorations'

const GitWorkspace = lazy(() =>
  import('./GitWorkspace').then((module) => ({ default: module.GitWorkspace })),
)

function GitWorkspaceBody({ visible }: { item: WorkItemLike; visible?: boolean }) {
  // The repository of the project this tab BELONGS to (a project kind, so the host states it). It
  // followed the focused project once, as an app-level tab: after a switch, a Git tab opened from
  // one project's branch pill staged and committed in another project's working tree.
  const projectId = useWorkItemProjectId()

  return (
    <>
      {/* The tab keeps its own project's tree fresh while it is on screen. */}
      <GitPoller projectId={visible === false ? null : projectId} />
      <Suspense fallback={<LoadingHint>Opening Git Workspace…</LoadingHint>}>
        <GitWorkspace projectId={projectId} />
      </Suspense>
    </>
  )
}

function InteractiveDiffSlot({ item, value }: { item: WorkItemLike; value?: unknown }) {
  const staging = value as
    | {
        projectId?: unknown
        path?: unknown
        mode?: unknown
        repoRoot?: unknown
      }
    | undefined
  if (
    !staging ||
    typeof staging.projectId !== 'string' ||
    typeof staging.path !== 'string' ||
    (staging.mode !== 'staged' && staging.mode !== 'unstaged')
  ) {
    return null
  }
  return (
    <DiffStagingView
      projectId={staging.projectId}
      path={staging.path}
      mode={staging.mode as LineStageMode}
      repoRoot={typeof staging.repoRoot === 'string' ? staging.repoRoot : undefined}
      title={item.title}
    />
  )
}

function ProvenanceSlot({ value }: { value?: unknown }) {
  if (!value || typeof value !== 'object') return null
  return <CommitProvenanceHeader provenance={value as CommitProvenance} />
}

let registered = false

/** Register the Git surface through the same open workbench seams as other mini apps. */
export function registerUi(host: MiniAppUiHost): void {
  if (registered) return
  registered = true

  host.workItems.register({
    kind: GIT_WORKSPACE_KIND,
    Component: GitWorkspaceBody,
    Icon: GitBranch,
    restorable: true,
    // A project kind: the workspace shows ONE project's repository, the one it was opened from.
    scope: 'project',
    placement: 'aux',
  })

  host.workItemSlots.register({
    slot: 'diff.interactive',
    Component: InteractiveDiffSlot,
  })
  // The poller follows the project it is mounted in, while that project's workspace is shown.
  host.projectSurfaces.register({
    surface: 'workspace.background',
    Component: GitPoller,
  })
  host.fileEditorEnhancers.register({
    id: 'git-workspace:history',
    match: () => true,
    Component: GitFileEnhancer,
  })
  host.fileTreeDecorations.register({
    id: 'git-workspace:file-tree',
    useIndex: useGitFileTreeDecorations,
  })
  // Declared, not drawn: the host renders both of these with the same control it gives its own
  // titlebar buttons and status segments. What used to be a hand-written button here had already
  // drifted from that recipe on height, focus and press feedback.
  host.statusItems.register({
    id: 'git-workspace:branch',
    placement: 'titlebar',
    useItem: useGitBranchStatusItem,
  })
  host.workItemSlots.register({
    slot: 'diff.provenance',
    Component: ProvenanceSlot,
  })

  host.railViewlets.register({
    kind: GIT_WORKSPACE_KIND,
    // Plain `Git`, like every sibling (`Reader`, `Trading`, `Database`): a display name may not
    // be padded with the container it opens in — the rail already says it is a workspace.
    title: 'Git',
    label: 'Git — changes, conflicts & history',
    defaultArea: 'bar',
    keywords: [
      'git',
      'source control',
      'changes',
      'conflicts',
      'merge',
      'history',
      'branches',
      'review',
    ],
    Icon: GitBranch,
  })
}
