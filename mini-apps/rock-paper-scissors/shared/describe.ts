import {
  theirMove,
  viewOwesAgentMove,
  type GameRecord,
  type PlayerView,
  type RoundView,
} from './game'

/**
 * The table as TEXT for the agent — tool results and the wake that asks for its move. Every sentence is built from a {@link PlayerView}, never from the stored game,
 * so no text can carry a move its reader may not see yet.
 */

/** The first characters of a digest — enough to compare by eye. */
export const shortDigest = (digest: string) => `${digest.slice(0, 8)}…`

/**
 * The running score at this table, from the agent's side — so a woken turn knows how this project's
 * rounds went without reading them back from a transcript that checkpoints may have folded.
 */
export function recordLine(record: GameRecord): string | null {
  if (record.won + record.lost + record.draw === 0) return null
  return `Score at this table: you ${record.lost}, the user ${record.won}, draws ${record.draw}.`
}

/** A revealed round from the agent's side: "Round 2: the user played rock, you played paper — you won." */
export function resultLine(round: RoundView): string | null {
  const theirs = theirMove(round)
  if (round.outcome === null || !round.mine || !theirs) return null
  const verdict =
    round.outcome === 'draw' ? 'a draw' : round.outcome === 'lost' ? 'you won' : 'the user won'
  return `Round ${round.number}: the user played ${theirs}, you played ${round.mine} — ${verdict}.`
}

/** Where the current round stands, from the agent's side. Never names a sealed move. */
export function roundLine(view: PlayerView): string {
  const round = view.round
  if (round.outcome !== null) return resultLine(round) ?? `Round ${round.number} is over.`
  if (viewOwesAgentMove(view)) {
    if (round.theirs)
      return `Round ${round.number}: the user has sealed their move (digest ${shortDigest(round.theirs.digest)}). Your move.`
    return `Round ${round.number}: you open. Seal your move; the user sees only its digest until they have chosen.`
  }
  if (round.mine)
    return `Round ${round.number}: your move is sealed. The user chooses next; the round reveals both.`
  return `Round ${round.number}: the user opens. The board wakes you after they have chosen.`
}

/** Everything the agent needs to act. */
export function describeForAgent(view: PlayerView): string {
  const previous = view.round.outcome === null ? view.history.at(-1) : undefined
  return [
    'Rock Paper Scissors — the user against you.',
    recordLine(view.record),
    previous ? resultLine(previous) : null,
    roundLine(view),
  ]
    .filter((line) => line !== null)
    .join('\n')
}
