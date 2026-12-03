import { Hono } from 'hono'
import { z } from 'zod'
import { jsonBody, tableAnswer, type MiniAppRouteContext } from '@localixai/mini-app-sdk/backend'

import { directions, MoveRefused, type Game } from '../shared/game'
import { MAX_HEADINGS, type GameService } from './game-service'

const turnsBody = z.object({
  fromTick: z.number().int().min(0),
  headings: z.array(z.enum(directions)).min(1).max(MAX_HEADINGS),
})
const emptyBody = z.object({})

/**
 * The view's routes. Every action answers with the NEW game. The table is the project the board
 * belongs to (`c.env.projectId`); a request outside any project is refused.
 */
export function createGameRoutes(games: GameService) {
  const answer = tableAnswer<Game>({
    missing: { code: 'no_game', message: 'This game belongs to no open project.' },
    refused: { error: MoveRefused, code: 'move_refused' },
  })
  return new Hono<MiniAppRouteContext>()
    .get('/game', (c) => {
      c.header('Cache-Control', 'no-store')
      return answer(c, (table) => games.read(table))
    })
    .post('/game/turns', jsonBody(turnsBody), (c) => {
      const { fromTick, headings } = c.req.valid('json')
      return answer(c, (table) => games.personTurns(table, fromTick, headings))
    })
    .post('/game/new', jsonBody(emptyBody), (c) => answer(c, (table) => games.newGame(table)))
}
