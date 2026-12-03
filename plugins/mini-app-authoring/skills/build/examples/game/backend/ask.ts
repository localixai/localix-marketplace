import { drawBoard, lastMoveLine, recordLine, threatLine, columnList } from '../shared/describe'
import { openColumns, type Game } from '../shared/game'

/**
 * HOW THE BOARD ASKS THE AGENT FOR ITS MOVE. The agent is woken in the chat open in the board's
 * project (`ctx.host.wake`, driven by the turn table) with the position and the one tool that
 * answers it. Nothing waits for the answer: the board shows "thinking" and the move lands through
 * the store feed when the tool is called. The wake says what code can see for certain (where a side
 * wins now), so the agent weighs a fact instead of working it out; the choice stays the agent's.
 */

/** The one tool a woken turn answers with. The host puts it on the wire before the turn starts. */
export const ANSWER_TOOLS = ['example_game']

/** One wake per position: a double click, a retry and a reminder for it are the same wake. */
export const positionKey = (game: Game) => `${game.id}:${game.moves.length}`

/**
 * The words the woken turn reads. No reply is asked for, because the board already shows the move,
 * and a chat line repeating it would cost a model call per move.
 */
export function askForMove(game: Game): string {
  return [
    lastMoveLine(game)?.concat(' Your move as O.') ?? 'A new game: you move first, as O.',
    recordLine(game.record),
    '',
    drawBoard(game),
    '',
    threatLine(game),
    `Call example_game with action "drop" and a column: ${columnList(openColumns(game.board))}.`,
  ]
    .filter((line) => line !== null)
    .join('\n')
}
