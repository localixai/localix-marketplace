import { lazy } from 'react'
import { Waypoints } from 'lucide-react'
import { screenUi } from '@localixai/mini-app-sdk/ui/app'
import { LoadingHint } from '@localixai/kit/empty-hint'
import { APP } from '../shared/model'

const App = lazy(() => import('./App').then((module) => ({ default: module.App })))

/**
 * The screen's registration. `scope: 'project'` gives every project its own tab, because the
 * board is the project's (the collections are `scope: 'project'` too). The agent is told which
 * tools read and change it.
 */
export const registerUi = screenUi({
  app: APP,
  scope: 'project',
  title: 'Canvas Board',
  label: 'Canvas Board — notes and links you and the agent arrange together',
  keywords: ['whiteboard', 'canvas', 'notes', 'diagram', 'mind map'],
  Icon: Waypoints,
  Screen: App,
  loading: <LoadingHint>Opening Canvas Board…</LoadingHint>,
  agentContext: {
    description:
      'Canvas Board: this project’s whiteboard, each note with its id, tone and position, and the links between them.',
    tools: [
      'canvas_board_add_note',
      'canvas_board_update_note',
      'canvas_board_remove_note',
      'canvas_board_connect',
      'canvas_board_disconnect',
      'canvas_board_arrange',
      'canvas_board_look',
      'canvas_board_list',
    ],
    nextSteps: [
      'Read the board with canvas_board_list first; it gives every note’s and link’s id.',
      'To change the board, call the matching tool with those ids.',
      'To point the person at something, call canvas_board_look: their open board pans to it.',
    ],
  },
})
