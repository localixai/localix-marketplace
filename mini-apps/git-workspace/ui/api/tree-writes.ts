/**
 * Writes that touch only the working tree and the index: staging (whole files or
 * selected lines), discarding, reverting one hunk, and appending to `.gitignore`.
 *
 * Grouped by what they invalidate rather than by subject. None of these can move
 * a ref, so each answers with the refreshed status ALONE — the store applies it,
 * patches the matching repo row, and repaints. Anything that CAN move a branch
 * tip lives in `ref-writes.ts` and answers with the branch list too.
 */
import { unwrapMiniAppResponse } from '@localixai/mini-app-sdk/ui'
import type { SourceControlMutation } from '../../backend/source-control/contracts'
import { client } from './client'

export const treeWrites = {
  async revertHunk(
    projectId: string,
    path: string,
    index: number,
    header: string,
    repoRoot?: string,
  ): Promise<SourceControlMutation> {
    return unwrapMiniAppResponse<SourceControlMutation>(
      await client.rpc['source-control']['revert-hunk'].$post({
        json: { projectId, path, index, header, repoRoot },
      }),
    )
  },

  /** Stage exactly the selected diff lines of a file. */
  async stageLines(
    projectId: string,
    path: string,
    lines: number[],
    diffId: string,
    repoRoot?: string,
  ): Promise<SourceControlMutation> {
    return unwrapMiniAppResponse<SourceControlMutation>(
      await client.rpc['source-control']['stage-lines'].$post({
        json: { projectId, path, lines, diffId, repoRoot },
      }),
    )
  },

  /** Unstage exactly the selected diff lines of a file. */
  async unstageLines(
    projectId: string,
    path: string,
    lines: number[],
    diffId: string,
    repoRoot?: string,
  ): Promise<SourceControlMutation> {
    return unwrapMiniAppResponse<SourceControlMutation>(
      await client.rpc['source-control']['unstage-lines'].$post({
        json: { projectId, path, lines, diffId, repoRoot },
      }),
    )
  },

  /** Discard exactly the selected diff lines from the working tree (destructive). */
  async discardLines(
    projectId: string,
    path: string,
    lines: number[],
    diffId: string,
    repoRoot?: string,
  ): Promise<SourceControlMutation> {
    return unwrapMiniAppResponse<SourceControlMutation>(
      await client.rpc['source-control']['discard-lines'].$post({
        json: { projectId, path, lines, diffId, repoRoot },
      }),
    )
  },

  async stage(
    projectId: string,
    paths: string[],
    repoRoot?: string,
  ): Promise<SourceControlMutation> {
    return unwrapMiniAppResponse<SourceControlMutation>(
      await client.rpc['source-control'].stage.$post({ json: { projectId, paths, repoRoot } }),
    )
  },

  async unstage(
    projectId: string,
    paths: string[],
    repoRoot?: string,
  ): Promise<SourceControlMutation> {
    return unwrapMiniAppResponse<SourceControlMutation>(
      await client.rpc['source-control'].unstage.$post({ json: { projectId, paths, repoRoot } }),
    )
  },

  async discard(
    projectId: string,
    paths: string[],
    repoRoot?: string,
  ): Promise<SourceControlMutation> {
    return unwrapMiniAppResponse<SourceControlMutation>(
      await client.rpc['source-control'].discard.$post({ json: { projectId, paths, repoRoot } }),
    )
  },

  /** Append gitignore patterns (repo-root anchored lines) to the repo's `.gitignore`. */
  async addToGitignore(
    projectId: string,
    patterns: string[],
    repoRoot?: string,
  ): Promise<SourceControlMutation> {
    return unwrapMiniAppResponse<SourceControlMutation>(
      await client.rpc['source-control'].gitignore.$post({
        json: { projectId, patterns, repoRoot },
      }),
    )
  },
}
