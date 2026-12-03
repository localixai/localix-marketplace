import { afterEach, describe, expect, test } from 'bun:test'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { z } from 'zod'
import type { MiniAppContext } from '@localixai/mini-app-sdk/backend'
import { register } from './index'
import { createSpaceRoutes } from './routes'
import { spacePaths } from './paths'
import { createSpaceTools } from './tools'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

type Result = { content: string; isError?: boolean; details?: { reveal?: unknown } }

/** The mini app's tools, called as a call in project `p1` would, over a fresh project folder. */
function tools() {
  const root = mkdtempSync(join(tmpdir(), 'project-space-tools-'))
  roots.push(root)
  const ctx = {
    userId: 'u1',
    cwd: root,
    z,
    defineTool: (definition: unknown) => definition,
    ui: { offer: (destination: object) => ({ type: 'ui.navigate', ...destination }) },
  } as unknown as MiniAppContext
  const registered = register(ctx).tools ?? []
  const call = (name: string, input: object) =>
    registered
      .find((candidate) => candidate.name === name)!
      .execute('call-1', input as never, undefined, undefined, {
        project: { id: 'p1' },
      } as never) as Promise<Result>
  return {
    root,
    registered,
    read: (input: object = {}) => call('space_read', input),
    apply: (input: object) => call('space_apply', input),
  }
}

describe('the agent tools', () => {
  test('the apply description lists every element type from the registry', () => {
    const { registered } = tools()
    const apply = registered.find((tool) => tool.name === 'space_apply')!
    for (const type of ['note', 'shape', 'frame', 'file', 'folder', 'image', 'document', 'link'])
      expect(apply.description).toContain(`${type}: `)
  })

  test('a batch reports each operation; one refusal does not fail the call', async () => {
    const { apply } = tools()
    const result = await apply({
      ops: [
        { op: 'create', type: 'note', id: 'a', text: 'Start' },
        { op: 'create', type: 'hologram' },
        { op: 'connect', from: 'a', to: 'missing' },
      ],
    })
    expect(result.isError).toBe(false)
    expect(result.content).toStartWith('1 of 3 applied; the refused ones changed nothing.')
    expect(result.content).toContain('1. create a')
    expect(result.content).toContain('2. REFUSED create: unknown type "hologram"')
    expect(result.details?.reveal).toMatchObject({ label: 'Open Project Space' })
  })

  test('"these" is what the person selected on the open board, as the tab told it', async () => {
    const { root, apply, read } = tools()
    await apply({
      ops: [
        { op: 'create', type: 'note', id: 'a', text: 'Chosen' },
        { op: 'create', type: 'note', id: 'b', text: 'Left out' },
      ],
    })
    const select = (ids: string[]) =>
      createSpaceRoutes().request(
        '/selection',
        { method: 'POST', body: JSON.stringify({ ids }), headers: { 'Content-Type': 'application/json' } },
        { userId: 'u1', projectId: 'p1', cwd: root },
      )
    expect((await select(['a'])).status).toBe(200)
    const chosen = await read({ selected: true })
    expect(chosen.content).toContain('Chosen')
    expect(chosen.content).not.toContain('Left out')
    await select([])
    expect((await read({ selected: true })).content).toContain('Nothing is selected')
  })

  test('a batch where nothing landed is the one failure', async () => {
    const { apply } = tools()
    expect((await apply({ ops: [{ op: 'delete', id: 'nothing' }] })).isError).toBe(true)
  })

  test('the read is a roster naming files by path and flagging the ones that are gone', async () => {
    const { root, apply, read } = tools()
    writeFileSync(join(root, 'kept.ts'), 'export {}')
    await apply({
      ops: [
        { op: 'create', type: 'file', id: 'k', props: { path: 'kept.ts' } },
        { op: 'create', type: 'file', id: 'g', props: { path: 'gone.ts' } },
      ],
    })
    const roster = (await read()).content
    expect(roster).toContain('[k] file (')
    expect(roster).toContain(': kept.ts')
    expect(roster).toContain('gone.ts — MISSING on disk')
  })
})

describe('apply writes the board of the call’s project', () => {
  test('the project’s folder holds the board the call changed', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'project-space-cwd-'))
    const project = mkdtempSync(join(tmpdir(), 'project-space-project-'))
    roots.push(cwd, project)
    const ctx = {
      userId: 'u1',
      cwd,
      z,
      defineTool: (definition: unknown) => definition,
      ui: { offer: () => undefined },
    } as unknown as MiniAppContext
    const apply = createSpaceTools(ctx, async (projectId) => (projectId === 'p1' ? project : cwd)).find(
      (tool) => tool.name === 'space_apply',
    )!
    const result = (await apply.execute(
      'call-1',
      { ops: [{ op: 'create', type: 'note', id: 'a', text: 'x' }] } as never,
      undefined,
      undefined,
      { project: { id: 'p1' } },
    )) as Result
    expect(result.isError).toBe(false)
    expect(existsSync(spacePaths(project).file)).toBe(true)
    expect(existsSync(spacePaths(cwd).file)).toBe(false)
  })
})
