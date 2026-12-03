import { useCallback } from 'react'
import { useTableGame } from '@localixai/mini-app-sdk/ui/game-table'

import { gameSchema, type Direction } from '../../shared/game'
import { ROUTE_PATH } from '../../shared/resource'

/**
 * The stored board and the things a person can do to it.
 *
 * Every request names the project the board BELONGS to (`useWorkItemProjectId`), never the
 * project on screen elsewhere. A save from another tab lands through the store feed
 * (`useStoreSnapshot`); only while that feed is not live does the board look for itself.
 */
export function useGame(active: boolean) {
  const game = useTableGame({
    miniApp: 'snake',
    route: ROUTE_PATH,
    schema: gameSchema,
    active,
    // No other side plays this board, so the board never needs to look for a move quickly.
    quick: () => false,
    failureMessage: 'The board could not be read. Check that Localix is running, then retry.',
  })
  const { act } = game
  const saveTurns = useCallback(
    (fromTick: number, headings: readonly Direction[]) => act('turns', { fromTick, headings }),
    [act],
  )

  return {
    ...game,
    saveTurns,
    newGame: () => act('new', {}),
  }
}
