/**
 * The store's READ side: the polled workspace snapshot, and switching which repo
 * it describes. Writes live in `mutations.ts`; this module never writes git.
 */
import { errorMessage } from '@localixai/mini-app-sdk/ui/utilities'
import type { SourceControlApi } from './mutations'
import { EMPTY_PROJECT, pickActiveRepo, type ProjectGitState } from './projectState'
import { keepFocusedStatus, keepRepos, sameJson } from './snapshotIdentity'

interface ReadTarget {
  byProject: Record<string, ProjectGitState>
  refresh: (projectId: string) => Promise<void>
}

type Set<S> = (fn: (s: S) => S | Partial<S>) => void

export interface WorkspaceReads {
  /** Re-fetch repos + the active repo's status/branches. Safe to call concurrently — overlapping calls de-dupe. */
  refresh: (projectId: string) => Promise<void>
  /**
   * Re-fetch after any already-running poll. Correctness-sensitive consumers
   * (the commit completion gate) use this so a poll started before the field was
   * focused cannot count as its fresh context read.
   */
  refreshFresh: (projectId: string) => Promise<void>
  /** Focus a repo (multi-root) and re-read its status/branches. No-op when already active. */
  setActiveRepo: (projectId: string, repoRoot: string) => Promise<void>
}

export function createWorkspaceReads<S extends ReadTarget>(
  api: SourceControlApi,
  set: Set<S>,
  get: () => S,
): WorkspaceReads {
  /**
   * The workspace read currently in flight per project, and WHICH repo focus it
   * speaks for.
   *
   * De-duping on the project alone (the Promise, not just a flag) meant a focus
   * change had to WAIT OUT the previous repo's poll: joining it would have
   * returned the old repo's snapshot, which the write guard then discards,
   * leaving the newly selected repo unread. Keyed on the focus too, a switch
   * issues its own read at once and the two are told apart when they land —
   * clicking another repository stopped costing a poll interval.
   */
  const inFlight = new Map<string, { focus: string | null; promise: Promise<void> }>()

  const writeSlice = (s: S, projectId: string, next: ProjectGitState): Partial<S> =>
    ({ byProject: { ...s.byProject, [projectId]: next } }) as Partial<S>

  async function read(projectId: string, prev: ProjectGitState | undefined): Promise<void> {
    if (!prev) set((s) => writeSlice(s, projectId, { ...EMPTY_PROJECT, loading: true }))
    // The focus this read speaks for. Everything it returns is written back only
    // while the project is STILL focused here — a repo switch that lands
    // mid-flight makes this snapshot describe the wrong tree, and `setActiveRepo`
    // issues the authoritative read for the new one.
    const selectionOwner = prev?.activeRepo ?? null
    try {
      const snapshot = await api.getWorkspace(projectId, selectionOwner ?? undefined)
      // A transient re-scan failure must not throw away a repository the user
      // already selected: keep the cached inventory when discovery came back
      // empty but we know better. On the FIRST load there is no trustworthy
      // snapshot, so an empty list is simply the truth.
      const cached = get().byProject[projectId]?.repos ?? prev?.repos ?? []
      const repos =
        snapshot.repos.length === 0 &&
        snapshot.status.isRepo &&
        cached.some((repo) => repo.root === snapshot.status.root)
          ? cached
          : snapshot.repos
      const activeRepo = pickActiveRepo(repos, snapshot.activeRepo ?? selectionOwner)
      // Identity-preserving write: most ticks return the same git state, so keep
      // every unchanged field ref (downstream memos keyed on `status` still bail)
      // and skip the set() entirely when nothing changed — zero re-renders.
      set((s) => {
        const cur = s.byProject[projectId]
        if ((cur?.activeRepo ?? null) !== selectionOwner) return s
        const keptRepos = keepRepos(cur?.repos ?? [], repos)
        const next: ProjectGitState = {
          status: keepFocusedStatus(cur?.status ?? null, snapshot.status, keptRepos),
          branches: sameJson(cur?.branches, snapshot.branches)
            ? (cur?.branches ?? null)
            : snapshot.branches,
          stashes: sameJson(cur?.stashes, snapshot.stashes)
            ? (cur?.stashes ?? [])
            : snapshot.stashes,
          repos: keptRepos,
          activeRepo,
          loading: false,
          error: null,
        }
        const unchanged =
          cur !== undefined &&
          next.status === cur.status &&
          next.branches === cur.branches &&
          next.stashes === cur.stashes &&
          next.repos === cur.repos &&
          cur.activeRepo === activeRepo &&
          !cur.loading &&
          cur.error === null
        return unchanged ? s : writeSlice(s, projectId, next)
      })
    } catch (err) {
      const message = errorMessage(err, 'Could not read source control.')
      set((s) => {
        const current = s.byProject[projectId]
        if ((current?.activeRepo ?? null) !== selectionOwner) return s
        return writeSlice(s, projectId, {
          ...(current ?? EMPTY_PROJECT),
          loading: false,
          error: message,
        })
      })
    }
  }

  return {
    refresh(projectId) {
      if (!projectId) return Promise.resolve()
      const prev = get().byProject[projectId]
      const focus = prev?.activeRepo ?? null
      const existing = inFlight.get(projectId)
      // Join an in-flight read only when it describes the SAME focus. A read for
      // the repo we just left cannot answer for the one we just picked.
      if (existing?.focus === focus) return existing.promise
      const entry: { focus: string | null; promise: Promise<void> } = {
        focus,
        promise: read(projectId, prev).finally(() => {
          // Only the entry this read owns clears itself; a newer focus has
          // already replaced it and must keep its own slot.
          if (inFlight.get(projectId) === entry) inFlight.delete(projectId)
        }),
      }
      inFlight.set(projectId, entry)
      return entry.promise
    },

    async refreshFresh(projectId) {
      if (!projectId) return
      // Awaiting the tracked promise also awaits its `finally`, so the following
      // refresh cannot accidentally join the older read again.
      await inFlight.get(projectId)?.promise.catch(() => undefined)
      await get().refresh(projectId)
    },

    async setActiveRepo(projectId, repoRoot) {
      if (get().byProject[projectId]?.activeRepo === repoRoot) return
      set((s) => {
        const current = s.byProject[projectId] ?? EMPTY_PROJECT
        const selected = current.repos.find((repo) => repo.root === repoRoot)
        return writeSlice(s, projectId, {
          ...current,
          activeRepo: repoRoot,
          // Switch the visible file set atomically with the focus. Branches and
          // stashes have no list-level snapshot, so clear them until the scoped
          // detail refresh lands rather than showing the previous repo.
          status: selected?.status ?? current.status,
          branches: null,
          stashes: [],
          error: null,
        })
      })
      // The authoritative read for the NEW focus, issued immediately: it is keyed
      // on that focus, so it neither joins nor waits for the previous repo's
      // poll, and whichever lands second is matched against the focus it owned
      // before it is allowed to write.
      await get().refresh(projectId)
    },
  }
}
