import {
  bestFieldScore,
  type SearchHit,
  type SearchProvider,
} from '@localixai/mini-app-sdk/backend'

import { SEARCH_PROVIDER_ID, taskUri } from '../shared/resource'
import type { BoardService } from './service'

/**
 * How global search reaches a card without knowing what a board is. It answers for ONE project's
 * board — the project the search names — because a board belongs to its project and nothing reads
 * across projects. A hit opens by its card URI, which the `kanban` anchor resolves.
 */

const ICON = 'kanban'

export function createBoardSearchProvider(boards: BoardService): SearchProvider {
  return {
    id: SEARCH_PROVIDER_ID,
    title: 'Tasks',
    tier: 'eager',
    icon: ICON,
    async search(userId, query) {
      if (!query.projectId) return []
      const projectId = query.projectId
      const tasks = (await boards.read({ userId, projectId }).catch(() => null))?.tasks ?? []
      const hits: SearchHit[] = []
      for (const task of tasks) {
        const score = bestFieldScore([task.title, task.description, task.id], query.text)
        if (score <= 0) continue
        hits.push({
          id: taskUri(projectId, task.id),
          domain: SEARCH_PROVIDER_ID,
          title: task.title,
          subtitle: task.id,
          icon: ICON,
          score,
        })
      }
      return hits
    },
  }
}
