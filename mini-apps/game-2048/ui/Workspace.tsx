import { Grid2x2, FolderOpen, RotateCcw } from 'lucide-react'
import { SegmentedRadioGroup } from '@localixai/mini-app-sdk/ui/segmented-control'
import { useElementVisible } from '@localixai/mini-app-sdk/ui/visibility'
import { IconButton } from '@localixai/kit/icon-button'
import { Button } from '@localixai/kit/button'
import { LoadingHint } from '@localixai/kit/empty-hint'
import { StateNotice } from '@localixai/kit/state-notice'
import { GameControlRow } from '@localixai/kit/game-status'
import { useNow } from '@localixai/mini-app-sdk/ui/now'

import { agentPlays, type Mode } from '../shared/game'
import { Board } from './game/Board'
import { GameOver, PlayToggle, TurnProblem, TurnStatus } from './game/TurnPanel'
import { useGame } from './game/useGame'

/**
 * This project's board: a compact control row, the board, and the result over it — the same frame as
 * Tic-Tac-Toe, Chess, Checkers and Battleship.
 *
 * The board follows the pane's width and stops at 36rem, where a tile is still a comfortable
 * target and the board still reads as one object; a short pane scrolls rather than shrinking it.
 * (Sizing by the pane's HEIGHT needs a size container, and a size container whose host gives it
 * no definite height collapses to nothing.) The status shares a row with the controls — who
 * plays, Stop or Continue, and a new game — so the board stays close to what is needed to play it.
 * The row keeps one height whatever the state, and what stopped the game floats over the board
 * ({@link TurnProblem}), so the board never moves. Who plays is one switch: **I play**, or
 * **Watch** the chat agent play.
 */
const BOARD_SIZE = 'min(100%, 36rem)'

const WHO_PLAYS = [
  { value: 'user', label: 'I play' },
  { value: 'agent', label: 'Watch' },
] as const

export function Workspace({ active = true }: { active?: boolean }) {
  const [ref, visible] = useElementVisible<HTMLDivElement>()
  const state = useGame(active && visible)
  const game = state.snapshot
  const now = useNow(1000, active && visible && agentPlays(game))

  return (
    <div ref={ref} className="h-full min-h-0 overflow-x-hidden overflow-y-auto">
      <h1 className="sr-only">2048</h1>
      <div className="flex min-h-full flex-col items-center justify-center gap-3 p-6">
        {!game ? (
          <div
            className="flex aspect-square items-center justify-center"
            style={{ width: BOARD_SIZE }}
          >
            {!state.hasTable ? (
              <StateNotice
                icon={FolderOpen}
                title="Open 2048 in a project"
                body="Each project has its own board, played by you or by the agent working in it."
              />
            ) : state.loading ? (
              <LoadingHint>Setting up the board…</LoadingHint>
            ) : (
              <StateNotice
                icon={Grid2x2}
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
              status={<TurnStatus game={game} now={now} />}
              controls={
                <>
                  <SegmentedRadioGroup<Mode>
                    aria-label="Who plays"
                    size="sm"
                    value={game.mode}
                    options={WHO_PLAYS}
                    disabled={state.sending}
                    onValueChange={(mode) => void state.setMode(mode)}
                  />
                  <PlayToggle
                    game={game}
                    now={now}
                    sending={state.sending}
                    onContinue={() => void state.remind()}
                    onStop={() => void state.stop()}
                  />
                  <IconButton
                    aria-label="New game"
                    tooltip="New game"
                    size="lg"
                    disabled={state.sending || game.moves === 0}
                    onClick={() => void state.newGame(game.mode)}
                  >
                    <RotateCcw />
                  </IconButton>
                </>
              }
            />
            <div className="relative" style={{ width: BOARD_SIZE }}>
              <Board
                game={game}
                playable={
                  active &&
                  visible &&
                  game.mode === 'user' &&
                  game.status === 'playing' &&
                  !state.sending
                }
                onMove={(direction) => void state.play(direction)}
              />
              <TurnProblem
                game={game}
                error={state.error}
                sending={state.sending}
                onRetry={() => state.refresh()}
                onContinue={() => void state.remind()}
              />
              <GameOver
                game={game}
                sending={state.sending}
                onNewGame={() => void state.newGame(game.mode)}
              />
            </div>
          </>
        )}
      </div>
    </div>
  )
}
