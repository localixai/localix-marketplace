import { CircleX, Keyboard, RefreshCw, RotateCcw, Trophy } from 'lucide-react'
import { Button } from '@localixai/kit/button'
import { GameProblem, GameStatus } from '@localixai/kit/game-status'
import { cn } from '@localixai/mini-app-sdk/ui/classes'

import type { Game } from '../../shared/game'
import { announcement, headline, resultLine, scoreLine, spokenHeadline } from './copy'

/**
 * The game's state on the same surfaces as the other games, none of them under the board and none
 * that moves it: {@link TurnStatus} (the state and the score) in the control row,
 * {@link TurnProblem} over the top of the board when a request failed, and {@link GameOver}, the
 * card that rises over the board when the game ends.
 */
export function TurnStatus({
  game,
  running,
}: {
  game: Game
  /** The person's snake is moving now. */
  running: boolean
}) {
  return (
    <>
      <GameStatus
        icon={game.status === 'playing' && <StateIcon />}
        title={headline(game, running)}
        detail={scoreLine(game)}
      />
      <p aria-live="polite" className="sr-only">
        {running ? '' : announcement(game)}
      </p>
    </>
  )
}

/** A failed request, with the way out. */
export function TurnProblem({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  if (!error) return null
  return (
    <GameProblem
      title={error}
      actions={
        <Button size="sm" variant="secondary" onClick={onRetry}>
          <RefreshCw data-icon="inline-start" />
          Retry
        </Button>
      }
    />
  )
}

function StateIcon() {
  return <Keyboard className="size-4 shrink-0 text-text-soft" aria-hidden />
}

export function GameOver({
  game,
  sending,
  onNewGame,
}: {
  game: Game
  sending: boolean
  onNewGame: () => void
}) {
  if (game.status === 'playing') return null
  const won = game.status === 'won'
  const Icon = won ? Trophy : CircleX
  const title = spokenHeadline(game)
  return (
    <div className="snake-over pointer-events-none absolute inset-0 z-(--z-raised) flex items-center justify-center">
      <div
        role="dialog"
        aria-label={title}
        className="pointer-events-auto flex w-[min(90%,20rem)] flex-col items-center gap-3 rounded-xl border border-border-soft bg-popover/90 px-6 py-5 text-center shadow-(--shadow-popover) backdrop-blur-md"
      >
        <Icon
          className={cn('size-7', won ? 'text-status-success' : 'text-text-soft')}
          aria-hidden
        />
        <div className="space-y-1">
          <h2 className={cn('text-lg font-semibold tracking-tight', won && 'text-status-success')}>
            {title}
          </h2>
          <p className="text-xs text-text-soft">{resultLine(game)}</p>
        </div>
        <Button variant="mono" size="lg" onClick={onNewGame} disabled={sending} autoFocus>
          <RotateCcw data-icon="inline-start" />
          New game
        </Button>
      </div>
    </div>
  )
}
