import { randomUUID } from 'node:crypto'

import {
  agentPlays,
  gameSchema,
  MoveRefused,
  newGame,
  type Direction,
  type Game,
  type Mode,
  STOPPED_REASON,
  stopped,
} from '../shared/game'
import { applyMove, playMoves, type Plan, type Played } from '../shared/play'
import { askAgent, positionKey, type TableRef, type Wake } from './ask-agent'
import { openJsonStore } from '@localixai/mini-app-sdk/backend'

/**
 * THE BOARD AT EACH PROJECT, and every way it changes.
 *
 * One board per project, kept in that project's own folder (`resolveDir`, the host's project
 * storage). Every operation names its project and resolves the folder AGAIN, through the host:
 * a project it refuses rejects before anything is read or written.
 *
 * Two kinds of caller change a game, and they differ in exactly one thing. A PERSON acts in the
 * view — a move, a new game, handing the board over, asking the agent to continue — and when the
 * board is then the agent's to play, the chat agent is woken (`askAgent`). The AGENT acts through
 * its tool and is never asked for anything: a tool that woke the agent would wake it again after
 * every call.
 */
export function createGameService(input: {
  /** The project's folder for this mini app; rejects for a project the host refuses. */
  resolveDir?: (userId: string, projectId: string) => Promise<string>
  /** `ctx.host.wake` — present on the backend load, where the routes live. */
  wake?: Wake
  now?: () => string
  newId?: () => string
  random?: () => number
}) {
  const now = input.now ?? (() => new Date().toISOString())
  const newId = input.newId ?? (() => randomUUID())
  const random = input.random ?? Math.random

  const storeFor = async (table: TableRef) => {
    if (!input.resolveDir)
      throw new Error('This app keeps no per-project data, so it cannot hold a board.')
    return openJsonStore({
      dir: await input.resolveDir(table.userId, table.projectId),
      file: 'game.json',
      schema: gameSchema,
      initial: newGame({ id: newId(), mode: 'user', now: now(), random }),
    })
  }

  const update = async (table: TableRef, change: (game: Game) => Game) =>
    (await storeFor(table)).update(change)

  /**
   * After a person's action: hand the board to the agent when it is now the agent's to play,
   * unless it was handed over for this position already (`again` is the reminder that asks
   * anyway). The answer is recorded only while the board still shows that position — the agent
   * may have moved before it arrived.
   */
  const summon = async (table: TableRef, game: Game, again = false): Promise<Game> => {
    if (!agentPlays(game) || (game.waiting?.status === 'thinking' && !again)) return game
    const key = positionKey(game)
    const waiting = await askAgent(input.wake, table, game, now())
    return update(table, (current) =>
      positionKey(current) === key && agentPlays(current) ? { ...current, waiting } : current,
    )
  }

  const fresh = (game: Game, mode: Mode) =>
    newGame({ id: newId(), mode, now: now(), best: game.best, random })

  return {
    read: async (table: TableRef): Promise<Game> => (await storeFor(table)).read(),

    // ── What a person does in the view ─────────────────────────────────────────────────────
    personMove: (table: TableRef, direction: Direction) =>
      update(table, (game) => applyMove(game, direction, 'user', now(), random)),
    newGame: async (table: TableRef, mode: Mode) =>
      summon(table, await update(table, (game) => fresh(game, mode))),
    /** Hand the board to `mode`; the agent is asked to play when it is handed to it. */
    mode: async (table: TableRef, mode: Mode) =>
      summon(table, await update(table, (game) => ({ ...game, mode, waiting: null }))),
    /** Ask the agent again to go on playing. */
    remind: async (table: TableRef) => summon(table, await (await storeFor(table)).read(), true),
    /** Pause the agent's play: its next move is refused until Continue (`remind`) hands it back. */
    stop: (table: TableRef) =>
      update(table, (game) =>
        agentPlays(game)
          ? { ...game, waiting: { since: now(), status: 'unreachable', reason: STOPPED_REASON } }
          : game,
      ),

    // ── What the agent does through its tool ───────────────────────────────────────────────
    /** Play `plan` as one change; see `playMoves` for what is skipped and refused. */
    agentMoves: async (table: TableRef, plan: Plan): Promise<Played> => {
      let result: Played | undefined
      await update(table, (current) => {
        if (stopped(current))
          throw new MoveRefused('The user stopped you. Wait until they press Continue.')
        result = playMoves(current, plan, 'agent', now(), random)
        return result.game
      })
      return result!
    },
    agentNewGame: (table: TableRef, mode: Mode) => update(table, (game) => fresh(game, mode)),
  }
}

export type GameService = ReturnType<typeof createGameService>
