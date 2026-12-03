import { lazy } from 'react'
import { Ship } from 'lucide-react'
import { projectGameUi } from '@localixai/mini-app-sdk/ui/project-game'
import { LoadingHint } from '@localixai/kit/empty-hint'

import { GAME_KIND, isGameUri } from '../shared/resource'

const Workspace = lazy(() =>
  import('./Workspace').then((module) => ({ default: module.Workspace })),
)

/** One board per project, its launcher and the anchor its tool opens (`projectGameUi`). */
export const registerUi = projectGameUi({
  miniApp: 'battleship',
  kind: GAME_KIND,
  title: 'Battleship',
  label: 'Battleship — play against the agent',
  keywords: ['game', 'battleship', 'sea battle', 'ships', 'play'],
  Icon: Ship,
  Workspace,
  loading: <LoadingHint>Opening Battleship…</LoadingHint>,
  agentContext: {
    description:
      'This project’s Battleship game. You and the user each have a hidden fleet and fire in turn; a hit earns another shot. When you owe a shot, the board wakes the chat open in this project with what you may see.',
    tools: ['battleship'],
    nextSteps: [
      'On your turn, fire with battleship action "fire" — after a hit, fire again.',
      'Read your side of the game with battleship action "state" before you comment on it.',
      'When the user asks to play or to start over, call battleship action "new_game".',
    ],
  },
  isBoardUri: isGameUri,
})
