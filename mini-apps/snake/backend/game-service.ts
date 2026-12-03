import { randomInt, randomUUID } from 'node:crypto'

import { openJsonStore, type TableRef } from '@localixai/mini-app-sdk/backend'

import { gameSchema, MoveRefused, newGame, replay, type Direction, type Game } from '../shared/game'

/** The most headings one save carries: about 30 s of play at one tick per 150 ms. */
export const MAX_HEADINGS = 200

/**
 * THE BOARD AT EACH PROJECT, and every way it changes.
 *
 * One board per project, kept in that project's own folder (`resolveDir`, the host's project
 * storage). Every operation names its project and resolves the folder AGAIN, through the host:
 * a project it refuses rejects before anything is read or written.
 *
 * The person's game runs in the view, which sends the headings it played (`personTurns`); they are
 * replayed here from the stored board, so what is saved is the board the rules make, not one the
 * view claims.
 */
export function createGameService(input: {
  /** The project's folder for this mini app; rejects for a project the host refuses. */
  resolveDir?: (userId: string, projectId: string) => Promise<string>
  now?: () => string
  newId?: () => string
  newSeed?: () => number
}) {
  const now = input.now ?? (() => new Date().toISOString())
  const newId = input.newId ?? (() => randomUUID())
  const newSeed = input.newSeed ?? (() => randomInt(0, 0xffffffff))

  const storeFor = async (table: TableRef) => {
    if (!input.resolveDir)
      throw new Error('This app keeps no per-project data, so it cannot hold a board.')
    return openJsonStore({
      dir: await input.resolveDir(table.userId, table.projectId),
      file: 'game.json',
      schema: gameSchema,
      initial: newGame({ id: newId(), now: now(), seed: newSeed() }),
    })
  }

  const read = async (table: TableRef) => (await storeFor(table)).read()
  const update = async (table: TableRef, change: (game: Game) => Game) =>
    (await storeFor(table)).update(change)

  const fresh = (game: Game) => newGame({ id: newId(), now: now(), best: game.best, seed: newSeed() })

  return {
    read,

    // ── What a person does in the view ─────────────────────────────────────────────────────
    /**
     * The headings the person played since tick `fromTick`, one per tick. Refused when the stored
     * board is not at that tick (another tab moved it, or a new game began): the view reads again.
     */
    personTurns: (table: TableRef, fromTick: number, headings: readonly Direction[]) =>
      update(table, (game) => {
        if (game.tick !== fromTick)
          throw new MoveRefused('The board moved on since. Read it again and continue from there.')
        return replay(game, headings)
      }),
    newGame: (table: TableRef) => update(table, fresh),
    /** A new game started by the chat agent: the person's to play. */
    agentNewGame: (table: TableRef) => update(table, fresh),
  }
}

export type GameService = ReturnType<typeof createGameService>
