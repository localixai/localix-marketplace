import type { UiAnchorWorkItem } from '@localixai/mini-app-sdk/ui'
import { miniAppWorkspace } from '@localixai/mini-app-sdk/ui/runtime'

import { BOARD_KIND, parseKanbanUri, TASK_KIND } from '../shared/resource'

/**
 * Where the board's tabs open, in one place: the board of a project, and one card beside it.
 *
 * Both are PROJECT-scoped. A board is one project's, so an open from the board's own tabs names
 * THAT project — the one the card belongs to — and the host puts the tab there, never in whichever
 * project happens to be active when the click lands.
 */

export const BOARD_TITLE = 'Board'

/** A card's tab id: owner-prefixed, one per card of the project it opens in. */
export const taskItemId = (taskId: string) => `${TASK_KIND}:${taskId}`

export function openBoard(projectId: string): void {
  miniAppWorkspace.openWorkItem({
    workKind: BOARD_KIND,
    id: BOARD_KIND,
    title: BOARD_TITLE,
    scope: projectId,
  })
}

/** Open one card on its own. `title` names the tab; the card's id stands in when unknown. */
export function openTask(projectId: string, task: { id: string; title?: string }): void {
  miniAppWorkspace.openWorkItem({
    workKind: TASK_KIND,
    id: taskItemId(task.id),
    title: task.title || task.id,
    scope: projectId,
    payload: { taskId: task.id },
  })
}

/**
 * What a board URI opens — the `kanban` anchor's answer, shared by search hits and the tool's
 * reveal. An anchor names no project: the HOST opens the tab in the project the link was followed
 * from, which is the project the search ran in or the tool call belongs to.
 */
export function resolveKanbanAnchor(uri: string): UiAnchorWorkItem | null {
  const address = parseKanbanUri(uri)
  if (!address) return null
  if (address.kind === 'board') {
    return {
      kind: 'work-item',
      workKind: BOARD_KIND,
      id: BOARD_KIND,
      title: BOARD_TITLE,
    }
  }
  return {
    kind: 'work-item',
    workKind: TASK_KIND,
    id: taskItemId(address.taskId),
    title: address.taskId,
    payload: { taskId: address.taskId },
  }
}
