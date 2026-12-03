import {
  miniAppApiFetch,
  miniAppApiUrl,
  unwrapMiniAppResponse,
} from '@localixai/mini-app-sdk/ui/transport'
import type { AppliedView, FileText, FolderListing, SpaceView, SteppedView } from '../shared/api'
import type { CameraReport } from '../shared/camera'
import type { SpaceOp } from '../shared/ops/contract'
import { ROUTE_PATH } from '../shared/resource'
import { readSpace, writeSpace } from './spaceUpdates'

/**
 * The board's routes, typed. Every call names the project the tab belongs to: the host resolves
 * the project to its folder, and the folder to its board — so a tab kept open while the person
 * switched projects keeps talking to its own project's board, never the active one.
 */
const route = (projectId: string, path: string, query: Record<string, string> = {}) => {
  const params = new URLSearchParams({ projectId, ...query })
  return `${ROUTE_PATH}${path}?${params.toString()}`
}

const read = async <T>(
  projectId: string,
  path: string,
  init?: RequestInit,
  query?: Record<string, string>,
) => {
  const signal = init?.signal ?? AbortSignal.timeout(init?.method === 'POST' ? 30_000 : 15_000)
  try {
    return await unwrapMiniAppResponse<T>(
      await miniAppApiFetch(route(projectId, path, query), { ...init, signal }),
    )
  } catch (error) {
    if (signal.aborted && signal.reason?.name === 'TimeoutError')
      throw new Error('The board took too long to answer. Check the board before trying again.')
    throw error
  }
}

const post = (body?: unknown): RequestInit => ({
  method: 'POST',
  ...(body === undefined
    ? {}
    : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
})

export const spaceApi = {
  space: (projectId: string) => readSpace(projectId, () => read<SpaceView>(projectId, '/space')),
  apply: (projectId: string, ops: readonly SpaceOp[]) =>
    writeSpace(projectId, () => read<AppliedView>(projectId, '/ops', post({ ops }))),
  undo: (projectId: string) =>
    writeSpace(projectId, () => read<SteppedView>(projectId, '/undo', post())),
  redo: (projectId: string) =>
    writeSpace(projectId, () => read<SteppedView>(projectId, '/redo', post())),
  /** Keep a pasted file beside the board; answers the reference to put on it. */
  keepFile: async (projectId: string, file: Blob, name: string) =>
    (
      await read<{ path: string }>(
        projectId,
        '/files',
        {
          method: 'POST',
          headers: { 'content-type': file.type || 'application/octet-stream' },
          body: file,
        },
        { name },
      )
    ).path,
  text: (projectId: string, path: string) =>
    read<FileText>(projectId, '/text', undefined, { path }),
  folder: (projectId: string, path: string) =>
    read<FolderListing>(projectId, '/folder', undefined, { path }),
  /** What the board shows after the agent's camera move `report.seq` (`useCameraBridge`). */
  cameraReport: (projectId: string, report: CameraReport) =>
    read<{ ok: true }>(projectId, '/camera/report', post(report)),
  /** What the person selected on the board, so the agent's `space_read` can read "these". */
  selection: (projectId: string, ids: readonly string[]) =>
    read<{ ok: true }>(projectId, '/selection', post({ ids })),
  /** A URL an `<img>` or an `<iframe>` can load a referenced file from. */
  rawUrl: (projectId: string, path: string, revision = '') =>
    miniAppApiUrl(route(projectId, '/raw', { path, ...(revision ? { v: revision } : {}) })),
}
