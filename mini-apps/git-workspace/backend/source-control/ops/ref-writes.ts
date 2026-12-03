/**
 * Writes that move a ref, rewrite history, or talk to a remote. Each answers
 * with the branch list alongside the refreshed status; commit and amend also
 * attach a best-effort provenance note to the new HEAD.
 */
import type { CommitNote } from '../contracts'
import type { SourceControlBackend } from '../ports'
import type { SourceControlRefWrites } from '../service-ref-writes'
import type { RepoAccess } from './repo-access'

export function createSourceControlRefWrites({ mutate }: RepoAccess): SourceControlRefWrites {
  /**
   * Best-effort provenance: attach a localix git note to the current HEAD after a
   * commit/amend. A failure here must NEVER surface — the user's commit already
   * succeeded (the note is a nicety, not the source of truth).
   */
  async function annotateHead(
    backend: SourceControlBackend,
    cwd: string,
    projectId: string | null,
    message: string,
  ): Promise<void> {
    try {
      const sha = await backend.resolveHead(cwd)
      if (!sha) return
      const note: CommitNote = {
        projectId,
        createdAt: new Date().toISOString(),
        // The rationale is the commit subject (first line).
        rationale: message.split('\n')[0]?.trim() || undefined,
      }
      await backend.writeCommitNote(cwd, sha, note)
    } catch {
      /* provenance is best-effort — swallow */
    }
  }

  return {
    revertCommit: (userId, projectId, hash, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.revertCommit(cwd, hash), {
        branches: true,
      }),

    cherryPick: (userId, projectId, hash, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.cherryPick(cwd, hash), { branches: true }),

    resetToCommit: (userId, projectId, hash, mode, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.resetToCommit(cwd, hash, mode), {
        branches: true,
      }),

    checkoutCommit: (userId, projectId, hash, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.checkoutCommit(cwd, hash), {
        branches: true,
      }),

    createBranchAt: (userId, projectId, name, hash, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.createBranchAt(cwd, name, hash), {
        branches: true,
      }),

    switchBranch: (userId, projectId, branch, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.switchBranch(cwd, branch), {
        branches: true,
      }),

    checkoutRemoteBranch: (userId, projectId, remoteRef, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.checkoutRemoteBranch(cwd, remoteRef), {
        branches: true,
      }),

    mergeBranch: (userId, projectId, branch, noFastForward, repoRoot) =>
      mutate(
        userId,
        projectId,
        repoRoot,
        (b, cwd) => b.mergeBranch(cwd, branch, { noFastForward }),
        {
          branches: true,
        },
      ),

    abortMerge: (userId, projectId, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.abortMerge(cwd), { branches: true }),

    createBranch: (userId, projectId, name, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.createBranch(cwd, name), {
        branches: true,
      }),

    renameBranch: (userId, projectId, from, to, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.renameBranch(cwd, from, to), {
        branches: true,
      }),

    deleteBranch: (userId, projectId, name, force, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.deleteBranch(cwd, name, force), {
        branches: true,
      }),

    commit: (userId, projectId, message, repoRoot) =>
      mutate(
        userId,
        projectId,
        repoRoot,
        async (b, cwd) => {
          await b.commit(cwd, message)
          await annotateHead(b, cwd, projectId, message)
        },
        { branches: true },
      ),

    amend: (userId, projectId, message, repoRoot) =>
      mutate(
        userId,
        projectId,
        repoRoot,
        async (b, cwd) => {
          await b.amend(cwd, message)
          // Amend rewrites HEAD to a new sha; re-annotate it with fresh provenance.
          await annotateHead(b, cwd, projectId, message)
        },
        { branches: true },
      ),

    nuke: (userId, projectId, removeUntracked, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.nukeWorkingTree(cwd, { removeUntracked }), {
        branches: true,
      }),

    interactiveRebase: (userId, projectId, fromHash, entries, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.interactiveRebase(cwd, fromHash, entries), {
        branches: true,
      }),

    rewordCommit: (userId, projectId, hash, message, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.rewordCommit(cwd, hash, message), {
        branches: true,
      }),

    fixupInto: (userId, projectId, hash, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.fixupInto(cwd, hash), { branches: true }),

    rebaseOnto: (userId, projectId, base, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.rebaseOnto(cwd, base), { branches: true }),

    rebaseContinue: (userId, projectId, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.rebaseContinue(cwd), { branches: true }),

    rebaseAbort: (userId, projectId, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.rebaseAbort(cwd), { branches: true }),

    rebaseSkip: (userId, projectId, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.rebaseSkip(cwd), { branches: true }),

    bisectStart: (userId, projectId, bad, good, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.bisectStart(cwd, bad, good), {
        branches: true,
      }),

    bisectMark: (userId, projectId, term, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.bisectMark(cwd, term), { branches: true }),

    bisectReset: (userId, projectId, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.bisectReset(cwd), { branches: true }),

    push: (userId, projectId, repoRoot, force) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.push(cwd, { force }), { branches: true }),

    pull: (userId, projectId, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.pull(cwd), { branches: true }),

    fetch: (userId, projectId, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.fetch(cwd), { branches: true }),

    createStash: (userId, projectId, input, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.createStash(cwd, input), {
        branches: true,
        stashes: true,
      }),

    applyStash: (userId, projectId, index, pop, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.applyStash(cwd, index, pop), {
        branches: true,
        stashes: true,
      }),

    dropStash: (userId, projectId, index, repoRoot) =>
      mutate(userId, projectId, repoRoot, (b, cwd) => b.dropStash(cwd, index), {
        branches: true,
        stashes: true,
      }),
  }
}
