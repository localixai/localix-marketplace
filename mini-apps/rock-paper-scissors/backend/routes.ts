import { Hono } from 'hono'
import { z } from 'zod'
import { jsonBody, tableAnswer, type MiniAppRouteContext } from '@localixai/mini-app-sdk/backend'

import { MoveRefused, moveSchema, PLAYERS, viewFor, type Game } from '../shared/game'
import type { GameService } from './game-service'

const playBody = z.object({ move: moveSchema })
const nextBody = z.object({ first: z.enum(PLAYERS).optional() })
const emptyBody = z.object({})

/**
 * The view's routes. Every action answers with the table AS THE PERSON MAY SEE IT
 * (`viewFor(game, 'you')`): the agent's sealed move travels as its digest alone, so it cannot be
 * read from the network panel before the round reveals it. The table is the project the view
 * names (`c.env.projectId`); a request outside any project is refused before any game is touched. A move the rules refuse answers 409 with the rules' own sentence.
 */
export function createGameRoutes(games: GameService) {
  const answer = tableAnswer({
    missing: { code: 'no_table', message: 'This table belongs to no open project.' },
    refused: { error: MoveRefused, code: 'move_refused' },
    view: (game: Game) => viewFor(game, 'you'),
  })

  return new Hono<MiniAppRouteContext>()
    .get('/game', (c) => {
      c.header('Cache-Control', 'no-store')
      return answer(c, (table) => games.read(table))
    })
    .post('/game/play', jsonBody(playBody), (c) =>
      answer(c, (table) => games.personMove(table, c.req.valid('json').move)),
    )
    .post('/game/next', jsonBody(nextBody), (c) =>
      answer(c, (table) => games.nextRound(table, c.req.valid('json').first)),
    )
    .post('/game/remind', jsonBody(emptyBody), (c) => answer(c, (table) => games.remind(table)))
}
