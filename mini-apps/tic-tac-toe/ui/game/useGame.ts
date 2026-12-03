import { useTableGame } from '@localixai/mini-app-sdk/ui/game-table'

import { gameSchema, owesAgentMove, type Mark } from '../../shared/game'
import { ROUTE_PATH } from '../../shared/resource'

/**
 * The board's state and the three things a person can do to it.
 *
 * Every request names the project the board BELONGS to (`useWorkItemProjectId`) — never the
 * project on screen elsewhere. A board kept mounted in another window keeps reading and waking its
 * own project's game. The agent's own move arrives through its tool; the store feed nudges the
 * board the moment it lands (`useStoreSnapshot`). Only while that feed is not live does the board
 * look for itself — quickly while the agent owes a move, slowly otherwise.
 */

export function useGame(active: boolean) {
  const game = useTableGame({
    miniApp: 'tic-tac-toe',
    route: ROUTE_PATH,
    schema: gameSchema,
    active,
    quick: owesAgentMove,
    failureMessage: 'The board could not be read. Check that Localix is running, then retry.',
  })
  const { act } = game

  return {
    ...game,
    play: (cell: number) => act('move', { cell }),
    newGame: (first?: Mark) => act('new', first ? { first } : {}),
    remind: () => act('remind', {}),
  }
}
