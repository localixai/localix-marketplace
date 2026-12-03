import { Grid3x3, FolderOpen, RotateCcw } from 'lucide-react'
import { useElementVisible } from '@localixai/mini-app-sdk/ui/visibility'
import { IconButton } from '@localixai/kit/icon-button'
import { Button } from '@localixai/kit/button'
import { LoadingHint } from '@localixai/kit/empty-hint'
import { StateNotice } from '@localixai/kit/state-notice'
import { GameControlRow } from '@localixai/kit/game-status'

import { TICK_MS } from '../shared/game'
import { Board } from './game/Board'
import { GameOver, TurnProblem, TurnStatus } from './game/TurnPanel'
import { useGame } from './game/useGame'
import { useHumanRun } from './game/useHumanRun'

/**
 * This project's board: a compact control row, the board, and the result over it — the same frame as
 * 2048 and the other games.
 *
 * The person steers; the chat agent reads the board with its tool and never steers. The person's
 * game runs in the view (`useHumanRun`), which saves the headings it played.
 */
const BOARD_SIZE = 'min(100%, 34rem)'

export function Workspace({ active = true }: { active?: boolean }) {
  const [ref, visible] = useElementVisible<HTMLDivElement>()
  const state = useGame(active && visible)
  const stored = state.snapshot
  const human = useHumanRun({
    stored,
    enabled:
      active && visible && stored?.status === 'playing' && !state.error,
    saveTurns: state.saveTurns,
  })
  const game = human.game
  // A save of the person's own run is not a request they wait on.
  const busy = state.sending && !human.running

  return (
    <div ref={ref} className="h-full min-h-0 overflow-x-hidden overflow-y-auto">
      <h1 className="sr-only">Snake</h1>
      <div className="flex min-h-full flex-col items-center justify-center gap-3 p-6">
        {!game ? (
          <div
            className="flex aspect-square items-center justify-center"
            style={{ width: BOARD_SIZE }}
          >
            {!state.hasTable ? (
              <StateNotice
                icon={FolderOpen}
                title="Open Snake in a project"
                body="Each project has its own board."
              />
            ) : state.loading ? (
              <LoadingHint>Setting up the board…</LoadingHint>
            ) : (
              <StateNotice
                icon={Grid3x3}
                title="The board is unavailable"
                body={state.error ?? 'Try again in a moment.'}
                actions={
                  <Button size="sm" variant="secondary" onClick={() => state.refresh()}>
                    Try again
                  </Button>
                }
                role="alert"
              />
            )}
          </div>
        ) : (
          <>
            <GameControlRow
              style={{ maxWidth: BOARD_SIZE }}
              status={<TurnStatus game={game} running={human.running} />}
              controls={
                <IconButton
                  aria-label="New game"
                  tooltip="New game"
                  size="lg"
                  disabled={busy || game.tick === 0}
                  onClick={() => void state.newGame()}
                >
                  <RotateCcw />
                </IconButton>
              }
            />
            <div className="relative" style={{ width: BOARD_SIZE }}>
              <Board
                game={game}
                playable={active && visible && game.status === 'playing'}
                glideMs={TICK_MS}
                onSteer={human.steer}
              />
              <TurnProblem error={state.error} onRetry={() => state.refresh()} />
              <GameOver
                game={game}
                sending={state.sending}
                onNewGame={() => void state.newGame()}
              />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
