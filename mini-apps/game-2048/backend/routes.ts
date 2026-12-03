import { Hono } from 'hono'
import { z } from 'zod'
import { jsonBody, tableAnswer, type MiniAppRouteContext } from '@localixai/mini-app-sdk/backend'
import { directions, modes, MoveRefused, type Game } from '../shared/game'
import type { GameService } from './game-service'

const moveBody = z.object({ direction: z.enum(directions) })
const modeBody = z.object({ mode: z.enum(modes) })
const emptyBody = z.object({})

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
    .post('/game/move', jsonBody(moveBody), (c) =>
      answer(c, (table) => games.personMove(table, c.req.valid('json').direction)),
    )
    .post('/game/new', jsonBody(modeBody), (c) =>
      answer(c, (table) => games.newGame(table, c.req.valid('json').mode)),
    )
    .post('/game/mode', jsonBody(modeBody), (c) =>
      answer(c, (table) => games.mode(table, c.req.valid('json').mode)),
    )
    .post('/game/remind', jsonBody(emptyBody), (c) => answer(c, (table) => games.remind(table)))
    .post('/game/stop', jsonBody(emptyBody), (c) => answer(c, (table) => games.stop(table)))
}
