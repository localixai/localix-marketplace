import { Hono } from 'hono'
import { z } from 'zod'
import { jsonBody, tableAnswer, type MiniAppRouteContext } from '@localixai/mini-app-sdk/backend'

import { MoveRefused, SIDES, type Game } from '../shared/game'
import type { GameService } from './game-service'

/** A move in coordinates, as the board sends it ("e2e4", "e7e8n"), or in SAN. */
const moveBody = z.object({ move: z.string().min(2).max(12) })
const newGameBody = z.object({ you: z.enum(SIDES).optional() })
const emptyBody = z.object({})

/**
 * The view's routes. Every action answers with the NEW game, so the board shows its result at
 * once. The table is the project the board belongs to: the view names it as `?projectId=`, and the host
 * resolves it into `c.env.projectId` — a request outside any project arrives with `''`, and is
 * refused here before any game is touched. A
 * move the rules refuse answers 409 with the rules' own sentence ("Ke2 is not a legal move here.").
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
      answer(c, (table) => games.personMove(table, c.req.valid('json').move)),
    )
    .post('/game/new', jsonBody(newGameBody), (c) =>
      answer(c, (table) => games.newGame(table, c.req.valid('json').you)),
    )
    .post('/game/remind', jsonBody(emptyBody), (c) => answer(c, (table) => games.remind(table)))
}
