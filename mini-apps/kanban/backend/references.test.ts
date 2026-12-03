import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { searchHitsOf } from '@localixai/mini-app-sdk/backend'

import { taskUri } from '../shared/resource'
import { createBoardSearchProvider } from './references'
import { createBoardService } from './service'

let root: string
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'kanban-refs-'))
})
afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

async function seeded() {
  const boards = createBoardService({
    resolveDir: async (_user, projectId) => join(root, projectId),
  })
  const project = { userId: 'u1', projectId: 'p1' }
  await boards.create(project, { title: 'Release', kind: 'epic' }, 'agent')
  await boards.create(project, { title: 'Write changelog', parentTaskId: 'LX-1' }, 'agent')
  return boards
}

describe('board search provider', () => {
  test('finds the cards of the project the search carries and opens them by URI', async () => {
    const provider = createBoardSearchProvider(await seeded())
    const hits = searchHitsOf(await provider.search('u1', { text: 'changelog', projectId: 'p1' }))
    expect(hits.map((hit) => [hit.title, hit.id])).toEqual([
      ['Write changelog', taskUri('p1', 'LX-2')],
    ])
  })

  test('without a project it answers nothing rather than reading every board', async () => {
    const provider = createBoardSearchProvider(await seeded())
    expect(await provider.search('u1', { text: 'changelog' })).toEqual([])
  })
})
