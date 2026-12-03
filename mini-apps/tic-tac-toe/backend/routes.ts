import { Hono } from 'hono'
import { z } from 'zod'
import { jsonBody, tableAnswer, type MiniAppRouteContext } from '@localixai/mini-app-sdk/backend'

import { MoveRefused, type Game } from '../shared/game'
import type { GameService } from './game-service'

const moveBody = z.object({ cell: z.number().int().min(0).max(8) })
const newGameBody = z.object({ first: z.enum(['X', 'O']).optional() })
const emptyBody = z.object({})

/**
 * The view's routes. Every action answers with the NEW game, so the board shows its result at
 * once. The table is the project the board belongs to: the view names it as `?projectId=`, and the
 * host resolves it into `c.env.projectId` — a request outside any project arrives with `''`, and is
 * refused here before any game is touched. A move the rules refuse answers 409 with the rules' own sentence ("The top left (cell 1) is
 * taken.").
 */
export function createGameRoutes(games: GameService) {
  const answer = tableAnswer<Game>({
    missing: { code: 'no_table', message: 'This board belongs to no open project.' },
    refused: { error: MoveRefused, code: 'move_refused' },
  })

  return new Hono<MiniAppRouteContext>()
    .get('/game', (c) => {
      c.header('Cache-Control', 'no-store')
      return answer(c, (table) => games.read(table))
    })
    .post('/game/move', jsonBody(moveBody), (c) =>
      answer(c, (table) => games.personMove(table, c.req.valid('json').cell)),
    )
    .post('/game/new', jsonBody(newGameBody), (c) =>
      answer(c, (table) => games.newGame(table, c.req.valid('json').first)),
    )
    .post('/game/remind', jsonBody(emptyBody), (c) => answer(c, (table) => games.remind(table)))
}
