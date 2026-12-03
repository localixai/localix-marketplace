import { randomUUID } from 'node:crypto'
import {
  createTurnTable,
  type TableRef,
  type TurnTableHosts,
} from '@localixai/mini-app-sdk/backend'

import {
  dropChip,
  newGame,
  other,
  owesAgentMove,
  gameSchema,
} from '../shared/game'
import type { Game, Player } from '../shared/game'
import { ANSWER_TOOLS, askForMove, positionKey } from './ask'

/**
 * THE GAME AT EACH PROJECT'S TABLE, and every way it changes.
 *
 * One board per project, kept in that project's own folder. The turn-taking is the
 * SDK's `createTurnTable`, the same for every game against the chat agent: the agent is woken for
 * the move it owes (once per position), and answers later with its tool. What is Connect Four's
 * own is here: what a move is, and who opens the next game.
 *
 * The person's own move is written and returned first, so the board shows it at once; the other
 * agent's move arrives later through the store feed.
 */
export function createGameService(
  hosts: TurnTableHosts & { now?: () => string; newId?: () => string },
) {
  const { now = () => new Date().toISOString(), newId = () => randomUUID(), ...tableHosts } = hosts
  const turns = createTurnTable({
    ...tableHosts,
    noun: 'board',
    now,
    schema: gameSchema,
    initial: () => newGame({ id: newId(), first: 'you', now: now() }),
    owes: owesAgentMove,
    key: positionKey,
    live: (game: Game) => game.status === 'playing',
    agentTurn: (game) => ({ message: askForMove(game), tools: ANSWER_TOOLS }),
  })

  /** The next game at this table: the score carries over, the other side opens. */
  const nextGame = (game: Game, at: string, first: Player = other(game.first)) =>
    newGame({ id: newId(), first, now: at, record: game.record })

  return {
    read: turns.read,

    // What a person does in the view. Each wakes the agent for the move it then owes.
    personDrop: (table: TableRef, column: number) =>
      turns.personTurn(table, (game, at) => dropChip(game, column, 'you', at)),
    newGame: (table: TableRef, first?: Player) =>
      turns.personTurn(table, (game, at) => nextGame(game, at, first)),
    remind: turns.remind,

    // What the agent does through its tool. None of it wakes anyone: the agent is the turn.
    /** `answered` says the drop answered the board's own question rather than a chat request. */
    agentDrop: (table: TableRef, column: number) =>
      turns.agentTurn(table, (game, at) => dropChip(game, column, 'agent', at)),
    /** The next game at this table, `first` opening. */
    agentNewGame: (table: TableRef, first: Player) =>
      turns.update(table, (game, at) => nextGame(game, at, first)),
  }
}

export type GameService = ReturnType<typeof createGameService>
