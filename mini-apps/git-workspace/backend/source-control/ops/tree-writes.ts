/**
 * Working-tree-only writes: hunk/line staging, stage/unstage/discard and
 * `.gitignore`. None of them moves a ref, so each answers with the refreshed
 * status alone (see `mutate`).
 */
import type { SourceControlTreeWrites } from '../service-tree-writes'
import type { RepoAccess } from './repo-access'

export function createSourceControlTreeWrites({ mutate }: RepoAccess): SourceControlTreeWrites {
  return {
    revertHunk: (userId, projectId, input, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.revertHunk(cwd, input)),

    stageLines: (userId, projectId, input, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.stageLines(cwd, input)),

    unstageLines: (userId, projectId, input, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.unstageLines(cwd, input)),

    discardLines: (userId, projectId, input, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.discardLines(cwd, input)),

    stage: (userId, projectId, paths, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.stage(cwd, paths)),

    unstage: (userId, projectId, paths, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.unstage(cwd, paths)),

    discard: (userId, projectId, paths, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.discard(cwd, paths)),

    addToGitignore: (userId, projectId, patterns, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.addToGitignore(cwd, patterns)),
  }
}
