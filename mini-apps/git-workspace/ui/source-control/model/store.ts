/**
 * The shared source-control store: one cached slice per project, the
 * polled read that fills it, and every write — each applied from its own answer.
 *
 * Composed from `git-store/`, one question per module: what a slice IS
 * (`projectState`), when a poll changed nothing (`snapshotIdentity`), how the
 * read and the repo focus work (`workspaceReads`), which writes exist and which
 * of them move refs (`mutations`), and how a write's answer lands
 * (`applyMutation`). Consumers subscribe through the narrow hooks at the bottom
 * of this file rather than the whole slice.
 */
import { create } from 'zustand'
import { useShallow } from 'zustand/react/shallow'
import { sourceControlApi as defaultSourceControlApi } from '../../api'
import { applyMutation } from './git-store/applyMutation'
import { headStamp } from './git-store/headStamp'
import {
  MUTATIONS,
  type MutationMethods,
  type MutationSpec,
  type SourceControlApi,
} from './git-store/mutations'
import { EMPTY_PROJECT, type ProjectGitState } from './git-store/projectState'
import { createWorkspaceReads, type WorkspaceReads } from './git-store/workspaceReads'

export type { ProjectGitState } from './git-store/projectState'
export { sourceControlFileStamp } from './git-store/fileStamp'

export interface SourceControlStore extends WorkspaceReads, MutationMethods {
  byProject: Record<string, ProjectGitState>
  /**
   * Monotonic counter bumped by every write that moves HEAD or a ref the graph
   * decorates (`MUTATIONS[*].bumpsLog`). The commit-log graph fetches its OWN
   * log, so it watches this to know when to re-read after an op fired from
   * OUTSIDE it (the header, the commit box, the branch switcher).
   */
  logVersion: number
}

/** Injectable factory keeps refresh/race semantics testable without a live API. */
export function createSourceControlStore(api: SourceControlApi = defaultSourceControlApi) {
  return create<SourceControlStore>((set, get) => {
    /** The repo header/commit/log ops target for a project (the focused repo). */
    const activeOf = (projectId: string): string | undefined =>
      get().byProject[projectId]?.activeRepo ?? undefined

    const writes = Object.fromEntries(
      Object.entries(MUTATIONS).map(([name, spec]) => {
        const { run, bumpsLog } = spec as MutationSpec<unknown[]>
        const method = async (projectId: string, ...args: unknown[]) => {
          const result = await run(api, { projectId, repo: activeOf(projectId) }, ...args)
          applyMutation(set, projectId, result, bumpsLog)
        }
        return [name, method]
      }),
    ) as MutationMethods

    return {
      byProject: {},
      logVersion: 0,
      ...createWorkspaceReads(api, set, get),
      ...writes,
    }
  })
}

export const useSourceControlStore = createSourceControlStore()

/**
 * Full cached slice for a project. Re-renders on ANY field change (a stash
 * write, a loading flip), so only a view that renders most of the slice should
 * use it — everything else subscribes through {@link useProjectGitField}.
 */
export function useProjectGit(projectId: string | null): ProjectGitState {
  return useSourceControlStore((s) =>
    projectId ? (s.byProject[projectId] ?? EMPTY_PROJECT) : EMPTY_PROJECT,
  )
}

/** One field of a project's slice; re-renders only when THAT field's reference changes. */
export function useProjectGitField<K extends keyof ProjectGitState>(
  projectId: string | null | undefined,
  key: K,
): ProjectGitState[K] {
  return useSourceControlStore(
    (s) => (projectId ? (s.byProject[projectId] ?? EMPTY_PROJECT) : EMPTY_PROJECT)[key],
  )
}

/** The focused repo's HEAD stamp (see `headStamp`) — a primitive, so it re-renders only on change. */
export function useHeadStamp(projectId: string | null | undefined): string {
  return useSourceControlStore((s) =>
    headStamp(projectId ? (s.byProject[projectId]?.status ?? null) : null, s.logVersion),
  )
}

/**
 * The discovered repo roots, compared by value.
 *
 * An editor only needs to know WHICH repos exist to resolve a file's owner. Read
 * through the whole slice, every open editor re-rendered on every poll that
 * changed any file's status; roots change only when discovery does.
 */
export function useProjectRepoRoots(projectId: string | null | undefined): string[] {
  return useSourceControlStore(
    useShallow((s) => (projectId ? (s.byProject[projectId]?.repos ?? []) : []).map((r) => r.root)),
  )
}
