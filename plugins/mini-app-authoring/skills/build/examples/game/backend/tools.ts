import {
  classifyByAction,
  type TableRef,
  type MiniAppContext,
} from '@localixai/mini-app-sdk/backend'

import { describeGame, drawBoard, lastMoveLine, recordLine, statusLine } from '../shared/describe'
import { COLUMNS, MoveRefused, type Game } from '../shared/game'
import { GAME_URI } from '../shared/resource'
import type { GameService } from './game-service'

/**
 * Reading the board is a read; every other action changes only this project's game, the app's own
 * state: `session`. Without a classifier the tool's `mutates: true` reads as `external`, and a
 * read-only plan would refuse even `state`.
 */
export const classifyGameCall = classifyByAction({
  state: { effect: 'read' },
  drop: { effect: 'session' },
  new_game: { effect: 'session' },
})

/** What the agent says when a game ends. Short: the board already shows how. */
const GAME_OVER_ASK =
  'The game is over. Tell the user the result in one short line and offer another.'

/** What a drop that answered the board's wake says while the game goes on. */
const NO_REPLY =
  'The board shows your move; no reply is needed. It wakes you when the user has moved.'

/** The table a call acts on: the project the call RUNS in, which the host names in its context. */
function tableOf(ctx: MiniAppContext, context: { project?: { id: string } } | undefined): TableRef {
  const projectId = context?.project?.id
  if (!projectId) throw new MoveRefused('Connect Four is played in a project; this call has none.')
  return { userId: ctx.userId, projectId }
}

/** What follows a move: what happened, the board, and what is expected next. */
function afterDrop(game: Game, answered: boolean): string {
  const next =
    answered && game.status === 'playing'
      ? NO_REPLY
      : game.status === 'playing'
        ? 'The board wakes you when the user has moved.'
        : [GAME_OVER_ASK, recordLine(game.record)].filter(Boolean).join(' ')
  return [[lastMoveLine(game), statusLine(game)].join(' '), '', drawBoard(game), '', next].join(
    '\n',
  )
}

/**
 * The agent's side of the game: ONE tool, `example_game`, whose `action` says what it does. One
 * tool rather than three because every tool's schema rides in every request of every run the app
 * is loaded for. Every action acts on the board of the project the call runs in, so an agent in
 * one project can never touch another project's board.
 *
 * Two rules from `docs/extending/mini-apps.md#results-a-tool-reports`:
 * - `isError: true` only when nothing was done: a refused drop shows the board as it now is;
 * - a drop that answers the board's wake says that no reply is needed while the game goes on: the
 *   board shows the move, and a chat line repeating it would be a second model call per move.
 */
export function createGameTools(ctx: MiniAppContext, games: GameService) {
  const { z } = ctx
  return [
    ctx.defineTool({
      name: 'example_game',
      label: 'Connect Four',
      description:
        'Play Connect Four with the user on this project’s board; you are O. "drop" puts your chip in a column, "state" reads the board, "new_game" starts a game.',
      inputSchema: z.object({
        action: z
          .enum(['drop', 'state', 'new_game'])
          .describe('What to do on this project’s board.'),
        column: z
          .number()
          .int()
          .min(1)
          .max(COLUMNS)
          .optional()
          .describe('For "drop": the column, 1 (left) to 7 (right).'),
        first: z
          .enum(['user', 'agent'])
          .optional()
          .describe('For "new_game": who moves first (default the user).'),
      }),
      mutates: true,
      classify: classifyGameCall,
      async execute(_toolCallId, input, _signal, _onUpdate, context) {
        let table: TableRef | null = null
        try {
          table = tableOf(ctx, context)
          if (input.action === 'state') return { content: describeGame(await games.read(table)) }
          if (input.action === 'new_game') {
            const game = await games.agentNewGame(table, input.first === 'agent' ? 'agent' : 'you')
            return {
              content: [
                'A new game is on this project’s board.',
                game.turn === 'agent'
                  ? 'You move first: call example_game with action "drop" now.'
                  : 'The user moves first; the board wakes you after their move.',
                '',
                drawBoard(game),
              ].join('\n'),
              // The view the person opens from the transcript: this project's board.
              details: ctx.ui.offer({
                uri: GAME_URI,
                label: 'Open Connect Four',
                description: 'This project’s board',
              }),
            }
          }
          if (input.column === undefined) throw new MoveRefused('Name the column: 1 to 7.')
          const { game, answered } = await games.agentDrop(table, input.column - 1)
          return { content: afterDrop(game, answered) }
        } catch (error) {
          if (!(error instanceof MoveRefused)) throw error
          const board = table ? `\n\n${describeGame(await games.read(table))}` : ''
          return { content: `${error.message}${board}`, isError: true }
        }
      },
    }),
  ]
}
