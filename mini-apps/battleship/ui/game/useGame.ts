import { useTableGame } from '@localixai/mini-app-sdk/ui/game-table'

import { owesAgentShot, playerViewSchema, type Player } from '../../shared/game'
import { ROUTE_PATH } from '../../shared/resource'

/**
 * The board's state and the four things a person can do to it.
 *
 * Every request names the project the board BELONGS to (`useWorkItemProjectId`) — never the
 * project on screen elsewhere. A board kept mounted in another window keeps reading and waking its
 * own project's game. What arrives is the person's VIEW — the agent's fleet is never sent to the browser, which
 * is why the store feed only nudges and the board re-reads its view through the route. The
 * agent's shot arrives through its tool, and the nudge comes the moment it lands
 * (`useStoreSnapshot`); only while that feed is not live does the board look for itself.
 */

export function useGame(active: boolean) {
  const game = useTableGame({
    miniApp: 'battleship',
    route: ROUTE_PATH,
    schema: playerViewSchema,
    active,
    quick: owesAgentShot,
    failureMessage: 'The board could not be read. Check that Localix is running, then retry.',
  })
  const { act } = game

  return {
    ...game,
    fire: (cell: number) => act('fire', { cell }),
    reshuffle: () => act('reshuffle', {}),
    newGame: (first?: Player) => act('new', first ? { first } : {}),
    remind: () => act('remind', {}),
  }
}
