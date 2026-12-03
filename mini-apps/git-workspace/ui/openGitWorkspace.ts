import { miniAppWorkspace } from '@localixai/mini-app-sdk/ui'

import { GIT_WORKSPACE_KIND } from './workItemKinds'

/**
 * Open (or focus) the Git workspace tab.
 *
 * Seven call sites used to spell the request out by hand, and four of them still named the
 * pre-namespace kind `'git-workspace'` — a kind the host no longer has a component for, so the
 * chip and every toast action opened an empty tab. One function means the kind, the id and the
 * title can only ever be the ones the mini app actually registered.
 *
 * The tab belongs to a project (`projectId`): a repository is a project's working directory, and
 * the tab used to be app-level and follow whichever project was in front — so a Git tab opened
 * from one project's branch pill showed, staged and committed in another project's tree.
 */
export function openGitWorkspace(projectId: string): void {
  miniAppWorkspace.openWorkItem({
    workKind: GIT_WORKSPACE_KIND,
    id: GIT_WORKSPACE_KIND,
    title: 'Git',
    scope: projectId,
  })
}
