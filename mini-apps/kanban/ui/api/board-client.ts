import {
  assertMiniAppResponse,
  miniAppApiFetch,
  unwrapMiniAppResponse,
} from '@localixai/mini-app-sdk/ui/transport'

import type {
  CreateKanbanTaskRequest,
  KanbanBoard,
  KanbanMove,
  KanbanTask,
  UpdateKanbanTaskRequest,
} from '../../shared/contracts'
import { ROUTE_PATH } from '../../shared/resource'

/**
 * The board's routes, typed, for ONE project's board at a time.
 *
 * Every call names the project it is about. The host resolves `?projectId=` against the person's
 * own projects and hands the route nothing for a foreign or deleted one, so a request without it
 * has no board to read — and a client that defaulted to "the active project" would act on whichever
 * project the person had switched to while a background tab kept talking. So the project is a
 * required argument of every method, never ambient state.
 *
 * Failures reject with the SDK's `MiniAppApiError`, which carries the route's own sentence and
 * code (`task_changed`, `forbidden_transition`, …) and its HTTP status (`taskIsGone` reads 404).
 */

const route = (projectId: string, path: string) =>
  `${ROUTE_PATH}${path}?projectId=${encodeURIComponent(projectId)}`

const card = (id: string) => `/tasks/${encodeURIComponent(id)}`

const json = (method: 'POST' | 'PATCH', body: unknown): RequestInit => ({
  method,
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify(body),
})

async function read<T>(projectId: string, path: string, init?: RequestInit): Promise<T> {
  return unwrapMiniAppResponse<T>(await miniAppApiFetch(route(projectId, path), init))
}

export const boardApi = {
  board: (projectId: string) => read<KanbanBoard>(projectId, '/board'),

  create: (projectId: string, input: CreateKanbanTaskRequest) =>
    read<KanbanTask>(projectId, '/tasks', json('POST', input)),

  /** One drag, one request: the server checks every move before writing any of them. */
  move: async (projectId: string, moves: readonly KanbanMove[]): Promise<KanbanTask[]> =>
    (await read<{ tasks: KanbanTask[] }>(projectId, '/moves', json('POST', { moves }))).tasks,

  task: (projectId: string, id: string) => read<KanbanTask>(projectId, card(id)),

  update: (projectId: string, id: string, patch: UpdateKanbanTaskRequest) =>
    read<KanbanTask>(projectId, card(id), json('PATCH', patch)),

  async remove(projectId: string, id: string): Promise<void> {
    await assertMiniAppResponse(
      await miniAppApiFetch(route(projectId, card(id)), { method: 'DELETE' }),
    )
  },
}
