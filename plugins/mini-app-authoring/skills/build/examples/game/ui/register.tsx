import { lazy } from 'react'
import { Grid3x3 } from 'lucide-react'
import { LoadingHint } from '@localixai/kit/empty-hint'
import { projectGameUi } from '@localixai/mini-app-sdk/ui/project-game'

import { APP } from '../shared/game'
import { GAME_KIND, isGameUri } from '../shared/resource'

// The board's code loads when the first board opens, not with the app.
const Workspace = lazy(() =>
  import('./Workspace').then((module) => ({ default: module.Workspace })),
)

/**
 * One board per project (`projectGameUi`): the work item with `scope: 'project'`, a launcher in
 * the rail's overflow, and the anchor that the new-game tool's link resolves through
 * (`isBoardUri`). `agentContext` describes the board and the tool that plays it. The returned
 * function registers once per host, however often the runtime calls it.
 */
export const registerUi = projectGameUi({
  miniApp: APP,
  kind: GAME_KIND,
  title: 'Connect Four',
  label: 'Connect Four: play against the agent',
  keywords: ['game', 'connect four', 'four in a row', 'play'],
  Icon: Grid3x3,
  Workspace,
  loading: <LoadingHint>Opening Connect Four…</LoadingHint>,
  agentContext: {
    description:
      'This project’s Connect Four board. The user plays X (red); you play O (amber). When you owe a move, the board wakes the chat open in this project with the position.',
    tools: ['example_game'],
    nextSteps: [
      'On your turn, drop with example_game action "drop": the user sees the board.',
      'Read the position with example_game action "state" before you comment on it.',
      'When the user asks to play or to start over, call example_game action "new_game".',
    ],
  },
  isBoardUri: isGameUri,
})
