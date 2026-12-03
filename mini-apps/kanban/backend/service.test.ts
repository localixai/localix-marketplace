import { afterEach, beforeEach, describe, expect, test } from 'bun:test'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import type { BoardEvent } from '../shared/contracts'
import { BoardRefusal } from '../shared/errors'
import { createBoardService, type BoardProject } from './service'

let root: string
const project: BoardProject = { userId: 'u1', projectId: 'p1' }
const dirOf = (userId: string, projectId: string) => join(root, userId, projectId)

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), 'kanban-service-'))
})
afterEach(async () => {
  await rm(root, { recursive: true, force: true })
})

const service = () => createBoardService({ resolveDir: async (u, p) => dirOf(u, p) })

describe('board service', () => {
  test('concurrent writes from separate loads all land, in order', async () => {
    // Two instances stand for the backend load and a run's tool load: they share no state but
    // the board's file, and must still not lose a write.
    const [a, b] = [service(), service()]
    const created = await Promise.all([
      a.create(project, { title: 'one' }, 'user'),
      b.create(project, { title: 'two' }, 'agent'),
      a.create(project, { title: 'three' }, 'user'),
    ])
    expect(created.map((task) => task.id).sort()).toEqual(['LX-1', 'LX-2', 'LX-3'])
    expect((await b.read(project)).tasks).toHaveLength(3)
  })

  test('announces a change to every subscriber of that board only, after it is written', async () => {
    const boards = service()
    const seen: BoardEvent[] = []
    const other: BoardEvent[] = []
    const stop = await boards.subscribe(project, (event) => seen.push(event))
    await boards.subscribe({ userId: 'u1', projectId: 'p2' }, (event) => other.push(event))
    const task = await boards.create(project, { title: 'watched' }, 'user')
    const onDisk = JSON.parse(await readFile(join(dirOf('u1', 'p1'), 'board.json'), 'utf8'))
    expect(onDisk.tasks[0].id).toBe(task.id)
    expect(seen).toEqual([{ type: 'task.created', projectId: 'p1', task }])
    expect(other).toEqual([])
    stop()
    await boards.remove(project, task.id)
    expect(seen).toHaveLength(1)
  })

  test('a failed write changes nothing and announces nothing', async () => {
    const boards = service()
    const seen: BoardEvent[] = []
    await boards.subscribe(project, (event) => seen.push(event))
    await expect(
      boards.create(project, { title: 'x', dependsOn: ['LX-7'] }, 'user'),
    ).rejects.toThrow(BoardRefusal)
    expect((await boards.read(project)).tasks).toEqual([])
    expect(seen).toEqual([])
  })

  test('an unreadable file reads as an empty board instead of throwing at every read', async () => {
    const boards = service()
    await boards.create(project, { title: 'x' }, 'user')
    await writeFile(join(dirOf('u1', 'p1'), 'board.json'), '{ not json')
    expect((await boards.read(project)).tasks).toEqual([])
  })

  test('an invalid input is a refusal that names the field', async () => {
    const refusal = await service()
      .create(project, { title: 'x'.repeat(201) }, 'user')
      .catch((error: unknown) => error)
    expect(refusal).toBeInstanceOf(BoardRefusal)
    expect((refusal as BoardRefusal).message).toStartWith('title:')
  })

  describe('assignment', () => {
    test('the project’s agent and the person are the owners a card can name', async () => {
      const boards = service()
      const owners: { agentId: string | null; assignee: string | null }[] = []
      for (const reference of ['agent', 'user', ' Agent ']) {
        const task = await boards.create(project, { title: reference, agent: reference }, 'agent')
        owners.push({ agentId: task.agentId, assignee: task.assignee })
      }
      expect(owners).toEqual([
        { agentId: 'agent', assignee: 'agent' },
        { agentId: 'user', assignee: 'you' },
        { agentId: 'agent', assignee: 'agent' },
      ])
    })

    test('any other owner is refused, naming the two there are', async () => {
      const refusal = await service()
        .create(project, { title: 'x', agent: 'designer' }, 'agent')
        .then(
          () => null,
          (error: unknown) => error as BoardRefusal,
        )
      expect(refusal?.code).toBe('owner_unknown')
      expect(refusal?.message).toContain('"agent"')
      expect(refusal?.message).toContain('"user"')
    })

    test('null unassigns', async () => {
      const boards = service()
      const task = await boards.create(project, { title: 'x', agent: 'agent' }, 'agent')
      const cleared = await boards.update(project, task.id, { agent: null }, 'user')
      expect({ agentId: cleared.agentId, assignee: cleared.assignee }).toEqual({
        agentId: null,
        assignee: null,
      })
    })
  })
})
