import { randomUUID } from 'node:crypto'
import { createTurnTable, seal, type TurnTableHosts } from '@localixai/mini-app-sdk/backend'

import {
  applyMove,
  gameSchema,
  newGame,
  nextRound,
  owesAgentMove,
  type Game,
  type Move,
  type Player,
} from '../shared/game'
import { ANSWER_TOOLS, askForMove, roundKey, type TableRef } from './ask-agent'

/**
 * THE TABLE AT EACH CHAT, and every way it changes.
 *
 * One table per project, kept in that project's own folder; the turn-taking — who is asked
 * for the agent's move, once per round, and how its answer lands — is the SDK's
 * `createTurnTable`, shared by every game against the chat agent.
 *
 * Every move is SEALED here, the moment it arrives (`seal`: a fresh salt and its digest), so the
 * stored round already holds the commitment the other side will be shown. A PERSON's action may
 * leave the agent owing a move, so it is asked (`askAgent`); the AGENT acts through its tools and
 * is never asked for anything.
 */
export function createGameService(
  input: TurnTableHosts & { now?: () => string; newId?: () => string },
) {
  const now = input.now ?? (() => new Date().toISOString())
  const newId = input.newId ?? (() => randomUUID())
  const play = (game: Game, player: Player, move: Move, at: string) =>
    applyMove(game, seal(move, player, at), at)
  const turns = createTurnTable({
    ...input,
    noun: 'table',
    now,
    schema: gameSchema,
    initial: () => newGame({ id: newId(), roundId: newId(), first: 'you', now: now() }),
    owes: owesAgentMove,
    key: roundKey,
    // The answer is recorded only while the round still waits for it.
    live: owesAgentMove,
    agentTurn: (game) => ({ message: askForMove(game), tools: ANSWER_TOOLS }),
  })

  return {
    read: turns.read,

    // ── What a person does in the view ─────────────────────────────────────────────────────
    personMove: (table: TableRef, move: Move) =>
      turns.personTurn(table, (game, at) => play(game, 'you', move, at)),
    /** The next round, opened by `first` — else by whoever did not open the last. */
    nextRound: (table: TableRef, first?: Player) =>
      turns.personTurn(table, (game, at) => nextRound(game, { id: newId(), now: at, first })),
    /** Ask the agent again for the move it owes. */
    remind: turns.remind,

    // ── What the agent does through its tools ──────────────────────────────────────────────
    /** `answered` says whether the move answered the table's own wake. */
    agentMove: (table: TableRef, move: Move) =>
      turns.agentTurn(table, (game, at) => play(game, 'agent', move, at)),
    /** The next round, `first` opening. */
    agentNextRound: (table: TableRef, first: Player) =>
      turns.update(table, (game, at) => nextRound(game, { id: newId(), now: at, first })),
  }
}

export type GameService = ReturnType<typeof createGameService>
