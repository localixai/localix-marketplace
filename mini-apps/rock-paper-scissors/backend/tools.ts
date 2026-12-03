import { classifyByAction, type MiniAppContext } from '@localixai/mini-app-sdk/backend'

import { describeForAgent, recordLine, resultLine, roundLine } from '../shared/describe'
import { MoveRefused, viewFor, type Game, type Move, type Player } from '../shared/game'
import { GAME_URI } from '../shared/resource'
import type { TableRef } from './ask-agent'
import type { GameService } from './game-service'

/** Reading the table is a read; every other action changes only this project's game — `session`. */
export const classifyRockPaperScissorsCall = classifyByAction({
  state: { effect: 'read' },
  play: { effect: 'session' },
  next_round: { effect: 'session' },
})

/**
 * The agent's side of the game — ONE tool, `rock_paper_scissors`, whose `action` says what it does.
 *
 * The table keeps the agent's move face down — the user sees only its digest until the round is
 * revealed — and no result ever names the agent's move before then: a result is shown to the user
 * too. The call's own arguments are the agent harness's to show; the tool cannot hide them.
 *
 * Every action acts on the table of the project the call RUNS in. A move that answers the table's
 * wake and leaves the round waiting for the user asks for no reply: there is nothing to say that
 * would not risk the move. A move that completes the round asks for one short line about it.
 */

/** What the agent is asked when its move reveals a round. */
export const ROUND_OVER_ASK =
  'The round is revealed on the table. React to it in one short line and offer the next round. If the rounds so far showed you a habit of this user’s you did not know, and you keep a memory across conversations, update your one note on Rock Paper Scissors there rather than adding another.'

type Result = { content: string; isError?: boolean; details?: unknown }

/** The table a tool call acts on: the project the call runs in. */
function tableOf(ctx: MiniAppContext, context: { project?: { id: string } } | undefined): TableRef {
  const projectId = context?.project?.id
  if (!projectId)
    throw new MoveRefused('Rock Paper Scissors is played in a project; this call has none.')
  return { userId: ctx.userId, projectId }
}

/** What a move that answered the table's wake says while the round waits for the user. */
const NO_REPLY = 'The table shows that you played; no reply is needed.'

function afterMove(game: Game, answered: boolean): Result {
  const view = viewFor(game, 'agent')
  if (view.round.outcome !== null)
    return {
      content: [resultLine(view.round), recordLine(view.record), '', ROUND_OVER_ASK]
        .filter((line) => line !== null)
        .join('\n'),
    }
  const keep = `${roundLine(view)} Do not name or hint at your move until the round is revealed.`
  return { content: answered ? `${keep} ${NO_REPLY}` : keep }
}

export function createGameTools(ctx: MiniAppContext, games: GameService) {
  const actions = {
    async play(table: TableRef, move: Move | undefined): Promise<Result> {
      if (!move) throw new MoveRefused('Name your move: `move`, one of rock, paper or scissors.')
      const { game, answered } = await games.agentMove(table, move)
      return afterMove(game, answered)
    },
    async state(table: TableRef): Promise<Result> {
      return { content: describeForAgent(viewFor(await games.read(table), 'agent')) }
    },
    async next_round(table: TableRef, first: Player): Promise<Result> {
      const game = await games.agentNextRound(table, first)
      return {
        content: [
          `Round ${game.round.number} is on this project’s table.`,
          first === 'agent'
            ? 'You open: call rock_paper_scissors with action "play" now.'
            : 'The user opens; the table wakes you after they have chosen.',
          recordLine(game.record),
        ]
          .filter((line) => line !== null)
          .join('\n'),
        details: ctx.ui.offer({
          uri: GAME_URI,
          label: 'Open Rock Paper Scissors',
          description: 'This project’s table',
        }),
      }
    },
  }

  return [
    ctx.defineTool({
      name: 'rock_paper_scissors',
      label: 'Rock Paper Scissors',
      description:
        'Play Rock Paper Scissors with the user on this project’s table. "play" commits your move face down — the table shows the user only its digest until they have chosen. "state" reads the table; "next_round" starts a round.',
      inputSchema: ctx.z.object({
        action: ctx.z
          .enum(['play', 'state', 'next_round'])
          .describe('What to do at this project’s table.'),
        move: ctx.z
          .enum(['rock', 'paper', 'scissors'])
          .optional()
          .describe('For "play": your move. Never repeat it in text before the reveal.'),
        first: ctx.z
          .enum(['user', 'agent'])
          .optional()
          .describe('For "next_round": who opens it (default the user).'),
      }),
      mutates: true,
      classify: classifyRockPaperScissorsCall,
      async execute(_toolCallId, input, _signal, _onUpdate, context) {
        let table: TableRef | null = null
        try {
          table = tableOf(ctx, context)
          switch (input.action) {
            case 'play':
              return await actions.play(table, input.move)
            case 'state':
              return await actions.state(table)
            case 'next_round':
              return await actions.next_round(table, input.first === 'agent' ? 'agent' : 'you')
          }
        } catch (error) {
          if (!(error instanceof MoveRefused)) throw error
          const shown = table
            ? `\n\n${describeForAgent(viewFor(await games.read(table), 'agent'))}`
            : ''
          return { content: `${error.message}${shown}`, isError: true }
        }
      },
    }),
  ]
}
