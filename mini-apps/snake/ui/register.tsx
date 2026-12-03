import { lazy } from 'react'
import { Worm } from 'lucide-react'
import { projectGameUi } from '@localixai/mini-app-sdk/ui/project-game'
import { LoadingHint } from '@localixai/kit/empty-hint'

import { GAME_KIND, isGameUri } from '../shared/resource'

const Workspace = lazy(() =>
  import('./Workspace').then((module) => ({ default: module.Workspace })),
)

/** One board per project, its launcher and the anchor its tool opens (`projectGameUi`). */
export const registerUi = projectGameUi({
  miniApp: 'snake',
  kind: GAME_KIND,
  title: 'Snake',
  label: 'Snake — play with the arrow keys',
  keywords: ['snake', 'game', 'arcade'],
  Icon: Worm,
  Workspace,
  loading: <LoadingHint>Opening Snake…</LoadingHint>,
  agentContext: {
    description:
      'This project’s Snake board. The user plays it with the arrow keys. You never steer; read it with snake action "state" to talk about it.',
    tools: ['snake'],
    nextSteps: ['Read the board with snake action "state".'],
  },
  isBoardUri: isGameUri,
})
