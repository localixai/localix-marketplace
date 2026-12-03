import { lazy } from 'react'
import { ChessKnight } from 'lucide-react'
import { projectGameUi } from '@localixai/mini-app-sdk/ui/project-game'
import { LoadingHint } from '@localixai/kit/empty-hint'

import { GAME_KIND, isGameUri } from '../shared/resource'

const Workspace = lazy(() =>
  import('./Workspace').then((module) => ({ default: module.Workspace })),
)

/** One board per project, its launcher and the anchor its tool opens (`projectGameUi`). */
export const registerUi = projectGameUi({
  miniApp: 'chess',
  kind: GAME_KIND,
  title: 'Chess',
  label: 'Chess — play against the agent',
  keywords: ['game', 'chess', 'play'],
  Icon: ChessKnight,
  Workspace,
  loading: <LoadingHint>Opening Chess…</LoadingHint>,
  agentContext: {
    description:
      'This project’s chess board. The user plays one colour and you the other. When you owe a move, the board wakes the chat open in this project with the position and the legal moves.',
    tools: ['chess'],
    nextSteps: [
      'On your turn, play one of the legal moves with chess action "move" — the user sees the board.',
      'Read the position with chess action "state" before you comment on it.',
      'When the user asks to play or to start over, call chess action "new_game".',
    ],
  },
  isBoardUri: isGameUri,
})
