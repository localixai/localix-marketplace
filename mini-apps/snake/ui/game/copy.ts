import type { Game } from '../../shared/game'

/**
 * The game in the PERSON's words — the view's headline and what a screen reader announces. Short,
 * because the state is already on the board beside it; {@link spokenHeadline} says it in full.
 */

export function headline(game: Game, running: boolean): string {
  if (game.status === 'won') return 'Board filled'
  if (game.status === 'over') return 'Crashed'
  return running ? 'Your snake' : 'Press an arrow key'
}

/** The headline as a sentence. */
export function spokenHeadline(game: Game): string {
  if (game.status === 'won') return 'You filled the board'
  if (game.status === 'over') return 'You crashed'
  return 'Your move'
}

/** "Score 12 · Best 30" — the numbers under the headline. */
export const scoreLine = (game: Game): string => `Score ${game.score} · Best ${game.best}`

/** What a screen reader hears when the game's state changes (not on every tick). */
export const announcement = (game: Game): string => `${spokenHeadline(game)}. ${scoreLine(game)}.`

/** The result card's line under its title. */
export const resultLine = (game: Game): string =>
  `${game.status === 'won' ? 'The snake fills the whole board.' : `Length ${game.snake.length}.`} ${scoreLine(game)}.`
