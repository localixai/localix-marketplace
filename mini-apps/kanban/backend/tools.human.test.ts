import { afterEach, expect, test } from 'bun:test'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'
import type { MiniAppContext } from '@localixai/mini-app-sdk/backend'

import { register } from './index'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

type Result = { content: string; isError?: boolean }

function board() {
  const root = mkdtempSync(join(tmpdir(), 'kanban-human-'))
  roots.push(root)
  const ctx = {
    userId: 'u1',
    z,
    projectStorage: { resolveDataDir: async (_u: string, p: string) => join(root, p) },
    defineTool: (definition: unknown) => definition,
    ui: { offer: (destination: object) => ({ type: 'ui.navigate', ...destination }) },
  } as unknown as MiniAppContext
  const kanban = (register(ctx).tools ?? []).find((candidate) => candidate.name === 'kanban')!
  const act = (input: object) =>
    kanban.execute('call-1', input as never, undefined, undefined, {
      project: { id: 'p1' },
    }) as Promise<Result>
  return { act }
}

test('a card assigned to the person cannot be taken or completed by the agent', async () => {
  const { act } = board()
  await act({
    action: 'create',
    creates: [{ title: 'Verify the release by hand', agent: 'user' }],
  })
  for (const action of ['take', 'complete']) {
    const refused = await act({ action, task_id: 'LX-1' })
    expect(refused.isError).toBe(true)
    expect(refused.content).toBe('LX-1 is assigned to the person; it waits for them.')
  }
})

test('a card handed back from the person to the agent can be taken again', async () => {
  const { act } = board()
  await act({ action: 'create', creates: [{ title: 'Pick the copy', agent: 'user' }] })
  await act({ action: 'update', task_id: 'LX-1', agent: 'agent' })
  expect((await act({ action: 'take', task_id: 'LX-1' })).isError).toBeFalsy()
})
