import { Hono, type Context } from 'hono'
import { jsonBody, jsonError, type MiniAppRouteContext } from '@localixai/mini-app-sdk/backend'

import {
  createKanbanTaskSchema,
  kanbanMovesSchema,
  updateKanbanTaskSchema,
} from '../shared/contracts'
import { BoardRefusal } from '../shared/errors'
import type { BoardProject, BoardService } from './service'

/**
 * The view's routes: a person's hand on the board. The board is the project it belongs to — the
 * view names it as `?projectId=`, and the host sets `c.env.projectId` ONLY after checking the user
 * owns that project — so a request for a foreign or deleted project arrives without one and is
 * refused before any card is read. Every write here is the `user` actor's, which is what makes the
 * board's transition table and the `user` origin mean anything.
 */
export function createBoardRoutes(boards: BoardService) {
  const answer = async <T>(
    c: Context<MiniAppRouteContext>,
    action: (project: BoardProject) => Promise<T>,
    status: 200 | 201 = 200,
  ) => {
    const projectId = c.env.projectId
    if (!projectId)
      return jsonError(c, 404, 'no_board', 'This board belongs to a project that is not available.')
    try {
      const result = await action({ userId: c.env.userId, projectId })
      return result === undefined ? c.body(null, 204) : c.json(result, status)
    } catch (error) {
      if (error instanceof BoardRefusal)
        return jsonError(c, error.status, error.code, error.message)
      return jsonError(c, 503, 'board_unavailable', 'The board could not be saved. Try again.')
    }
  }

  return (
    new Hono<MiniAppRouteContext>()
      .get('/board', (c) => {
        c.header('Cache-Control', 'no-store')
        return answer(c, (project) => boards.read(project))
      })
      .post('/tasks', jsonBody(createKanbanTaskSchema), (c) =>
        answer(c, (project) => boards.create(project, c.req.valid('json'), 'user'), 201),
      )
      // One drag, one request: the batch lands together or not at all.
      .post('/moves', jsonBody(kanbanMovesSchema), (c) =>
        answer(c, async (project) => ({
          tasks: await boards.move(project, c.req.valid('json').moves, 'user'),
        })),
      )
      .get('/tasks/:id', (c) => answer(c, (project) => boards.get(project, c.req.param('id'))))
      .patch('/tasks/:id', jsonBody(updateKanbanTaskSchema), (c) =>
        answer(c, (project) =>
          boards.update(project, c.req.param('id'), c.req.valid('json'), 'user'),
        ),
      )
      .delete('/tasks/:id', (c) =>
        answer(c, (project) => boards.remove(project, c.req.param('id'))),
      )
  )
}
