import { randomUUID } from 'node:crypto'

import {
  applyMove,
  gameSchema,
  newGame,
  owesAgentMove,
  type Game,
  type Mark,
} from '../shared/game'
import { ANSWER_TOOLS, askForMove, positionKey, type TableRef } from './ask-agent'
import { createTurnTable, type TurnTableHosts } from '@localixai/mini-app-sdk/backend'

/**
 * THE GAME AT EACH PROJECT'S TABLE, and every way it changes.
 *
 * One board per project, kept in that project's own folder; the turn-taking — who is asked
 * for O's move, once per position, and how its answer lands — is the SDK's `createTurnTable`,
 * shared by every game against the chat agent. What is tic-tac-toe's own is here: what a move
 * is, and who opens the next game at the table.
 *
 * The agent answers O: it is woken after the person's move and moves with its tool later, so the
 * person's own move is written and returned first, and the board shows it at once.
 */
export function createGameService(
  input: TurnTableHosts & { now?: () => string; newId?: () => string },
) {
  const now = input.now ?? (() => new Date().toISOString())
  const newId = input.newId ?? (() => randomUUID())
  const turns = createTurnTable({
    ...input,
    noun: 'board',
    now,
    schema: gameSchema,
    initial: () => newGame({ id: newId(), first: 'X', now: now() }),
    owes: owesAgentMove,
    key: positionKey,
    live: (game: Game) => game.status === 'playing',
    agentTurn: (game) => ({ message: askForMove(game), tools: ANSWER_TOOLS }),
  })

  const other = (mark: Mark): Mark => (mark === 'X' ? 'O' : 'X')
  /** The next game at this table: the other side opens, and the score carries over. */
  const nextGame = (game: Game, at: string, first?: Mark) =>
    newGame({
      id: newId(),
      first: first ?? other(game.first),
      now: at,
      record: game.record,
    })

  return {
    read: turns.read,

    // ── What a person does in the view ─────────────────────────────────────────────────────
    /** Play X at `cell` (0–8). */
    personMove: (table: TableRef, cell: number) =>
      turns.personTurn(table, (game, at) => applyMove(game, cell, 'you', at)),
    /** The next game at this table, opened by `first` — else by whoever did not open the last. */
    newGame: (table: TableRef, first?: Mark) =>
      turns.personTurn(table, (game, at) => nextGame(game, at, first)),
    /** Ask the agent again for the move it owes. */
    remind: turns.remind,

    // ── What the agent does through its tools ──────────────────────────────────────────────
    /**
     * Play O at `cell` (0–8). `answered` says whether the move answered the board's own question —
     * a wake was waiting on it — rather than a request typed in the chat.
     */
    agentMove: (table: TableRef, cell: number) =>
      turns.agentTurn(table, (game, at) => applyMove(game, cell, 'agent', at)),
    /** The next game at this table, with `first` moving first. */
    agentNewGame: (table: TableRef, first: Mark) =>
      turns.update(table, (game, at) => nextGame(game, at, first)),
  }
}

export type GameService = ReturnType<typeof createGameService>
