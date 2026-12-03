import {
  classifyByAction,
  type MiniAppContext,
  type TableRef,
} from '@localixai/mini-app-sdk/backend'

import { describeGame } from '../shared/describe'
import { MoveRefused } from '../shared/game'
import { GAME_URI } from '../shared/resource'
import type { GameService } from './game-service'

/** Reading the board is a read; a new game changes only this project's board — `session`. */
export const classifySnakeCall = classifyByAction({
  state: { effect: 'read' },
  new_game: { effect: 'session' },
})

/**
 * The chat agent's side of Snake — ONE tool, `snake`, that never steers: the person does. `state` reads the board so the agent can talk about it; `new_game` sets up
 * this project's board and offers it. Every action acts on the board of the project the call RUNS
 * in.
 */
export function createGameTools(ctx: MiniAppContext, games: GameService) {
  const tableOf = (context: { project?: { id: string } } | undefined): TableRef => {
    const projectId = context?.project?.id
    if (!projectId) throw new MoveRefused('Snake is played in a project; this call has none.')
    return { userId: ctx.userId, projectId }
  }
  return [
    ctx.defineTool({
      name: 'snake',
      label: 'Snake',
      description:
        'This project’s Snake board. You never steer: the user plays with the arrow keys. "state" reads the board; "new_game" sets up a fresh board for the user and offers it.',
      inputSchema: ctx.z.object({
        action: ctx.z.enum(['state', 'new_game']).describe('What to do on this project’s board.'),
      }),
      mutates: true,
      classify: classifySnakeCall,
      async execute(_toolCallId, input, _signal, _onUpdate, context) {
        try {
          const table = tableOf(context)
          if (input.action === 'state') return { content: describeGame(await games.read(table)) }
          const game = await games.agentNewGame(table)
          return {
            content: [
              'A new game is on this project’s board. The user starts it with an arrow key.',
              '',
              describeGame(game),
            ].join('\n'),
            details: ctx.ui.offer({
              uri: GAME_URI,
              label: 'Open Snake',
              description: 'This project’s game',
            }),
          }
        } catch (error) {
          if (!(error instanceof MoveRefused)) throw error
          return { content: error.message, isError: true }
        }
      },
    }),
  ]
}
