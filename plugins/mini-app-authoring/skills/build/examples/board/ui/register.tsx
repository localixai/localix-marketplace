import { lazy } from 'react'
import { Kanban } from 'lucide-react'
import { screenUi } from '@localixai/mini-app-sdk/ui/app'
import { LoadingHint } from '@localixai/kit/empty-hint'
import { APP } from '../shared/model'

const App = lazy(() => import('./App').then((module) => ({ default: module.App })))

/**
 * The screen's registration: its tab, its launcher, and how the agent's tools reach the board.
 * `scope: 'project'` gives every project its own tab, whose screen is handed that project; it
 * matches the collection's `scope: 'project'` and `useCollection({ scope: 'project' })`.
 */
export const registerUi = screenUi({
  app: APP,
  title: 'Board',
  label: 'Board — this project’s kanban, kept by you and the agent',
  keywords: ['board', 'kanban', 'cards', 'tasks'],
  Icon: Kanban,
  Screen: App,
  scope: 'project',
  loading: <LoadingHint>Opening the board…</LoadingHint>,
  agentContext: {
    description: 'Board: this project’s cards by column, each with its id, points and due day.',
    tools: ['example_board_show', 'example_board_add_card', 'example_board_move_card'],
    nextSteps: [
      'Read the board with example_board_show before you answer about it; it gives each card’s id.',
      'When the person asks to add a task or move one, call the matching tool with that id.',
    ],
  },
})
