import { randomUUID } from 'node:crypto'

import {
  applyMove,
  gameSchema,
  newGame,
  owesAgentMove,
  resign,
  type Game,
  type Side,
} from '../shared/game'
import { other } from '../shared/rules'
import { ANSWER_TOOLS, askForMove, positionKey, type TableRef } from './ask-agent'
import { createTurnTable, type TurnTableHosts } from '@localixai/mini-app-sdk/backend'

/**
 * THE GAME AT EACH PROJECT'S TABLE, and every way it changes.
 *
 * One board per project, kept in that project's own folder; the turn-taking — who is asked
 * for the other colour's move, once per position, and how its answer lands — is the SDK's
 * `createTurnTable`, shared by every game against the chat agent. What is checkers' own is here:
 * what a move is, and what the next game at the table looks like.
 *
 * The agent answers the other colour: it is woken after the person's move and moves with its tool
 * later, so the person's own move is written and returned first, and the board shows it at once.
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
    initial: () => newGame({ id: newId(), you: 'white', now: now() }),
    owes: owesAgentMove,
    key: positionKey,
    live: (game: Game) => game.status === 'playing',
    agentTurn: (game) => ({ message: askForMove(game), tools: ANSWER_TOOLS }),
  })

  /** The next game at this table: the person takes the other colour, and the score carries over. */
  const nextGame = (game: Game, at: string, you?: Side) =>
    newGame({
      id: newId(),
      you: you ?? other(game.you),
      now: at,
      record: game.record,
    })

  return {
    read: turns.read,

    // ── What a person does in the view ─────────────────────────────────────────────────────
    /** Play the move visiting `squares` (0–63, start first). */
    personMove: (table: TableRef, squares: number[]) =>
      turns.personTurn(table, (game, at) => applyMove(game, squares, 'you', at)),
    /** The next game at this table, the person on `you` — else on the other colour. */
    newGame: (table: TableRef, you?: Side) =>
      turns.personTurn(table, (game, at) => nextGame(game, at, you)),
    /** Ask the agent again for the move it owes. */
    remind: turns.remind,

    // ── What the agent does through its tools ──────────────────────────────────────────────
    /**
     * Play the move visiting `squares`. `answered` says whether the move answered the board's own
     * question — a wake was waiting on it — rather than a request typed in the chat.
     */
    agentMove: (table: TableRef, squares: number[]) =>
      turns.agentTurn(table, (game, at) => applyMove(game, squares, 'agent', at)),
    /** The next game at this table, the user on `you`. */
    agentNewGame: (table: TableRef, you: Side) =>
      turns.update(table, (game, at) => nextGame(game, at, you)),
    /** Resign the game at this table: the user wins. */
    agentResign: (table: TableRef) => turns.update(table, (game) => resign(game)),
  }
}

export type GameService = ReturnType<typeof createGameService>
