import { Hono } from 'hono'
import { z } from 'zod'
import { jsonBody, tableAnswer, type MiniAppRouteContext } from '@localixai/mini-app-sdk/backend'

import { COLUMNS, MoveRefused, PLAYERS, type Game } from '../shared/game'
import type { GameService } from './game-service'

const dropBody = z.object({
  column: z
    .number()
    .int()
    .min(0)
    .max(COLUMNS - 1),
})
const newGameBody = z.object({ first: z.enum(PLAYERS).optional() })
const emptyBody = z.object({})

/**
 * The screen's routes, under `/rpc/example-game`. Every action answers with the NEW game, so the
 * board shows its result at once. The table is the project the board belongs to: the screen names
 * it as `?projectId=`, and the host resolves it into `c.env.projectId`. A request outside any
 * project arrives with `''` and is refused before a game is touched. A move the rules refuse
 * answers 409 with the rules' own sentence.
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
    .post('/game/drop', jsonBody(dropBody), (c) =>
      answer(c, (table) => games.personDrop(table, c.req.valid('json').column)),
    )
    .post('/game/new', jsonBody(newGameBody), (c) =>
      answer(c, (table) => games.newGame(table, c.req.valid('json').first)),
    )
    .post('/game/remind', jsonBody(emptyBody), (c) => answer(c, (table) => games.remind(table)))
}
