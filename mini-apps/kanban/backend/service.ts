import type { z } from 'zod'

import {
  createKanbanTaskSchema,
  updateKanbanTaskSchema,
  type BoardEvent,
  type CreateKanbanTaskRequest,
  type KanbanBoard,
  type KanbanMove,
  type KanbanOrigin,
  type KanbanTask,
  type UpdateKanbanTaskRequest,
} from '../shared/contracts'
import { BoardRefusal } from '../shared/errors'
import { resolveOwner, type KanbanActor } from '../shared/rules'
import {
  applyMoves,
  createTask,
  removeTask,
  requireTask,
  takeTask,
  updateTask,
  type Assignment,
} from './operations'
import { openBoardStore, type BoardStore } from './store'

/** The board a call acts on: the project it belongs to, and that project's owner. */
export interface BoardProject {
  userId: string
  projectId: string
}

export interface BoardServiceDeps {
  /** The project's mini app folder; the host rejects a project the user does not own. */
  resolveDir: (userId: string, projectId: string) => Promise<string>
  now?: () => string
}

/** An input the contract refuses is the caller's to fix, so it answers as a refusal naming the field. */
function parseInput<S extends z.ZodType>(schema: S, raw: unknown): z.output<S> {
  const parsed = schema.safeParse(raw)
  if (parsed.success) return parsed.data
  const issue = parsed.error.issues[0]
  const field = issue?.path.map(String).join('.') || 'input'
  throw new BoardRefusal(400, 'invalid_task', `${field}: ${issue?.message ?? 'invalid'}`)
}

/**
 * The board's service: each write validates its input, resolves the named owner (the project's
 * agent or the person), and runs as ONE operation behind the board's queue.
 */
export function createBoardService(deps: BoardServiceDeps) {
  const now = deps.now ?? (() => new Date().toISOString())
  const storeOf = async (project: BoardProject): Promise<BoardStore> =>
    openBoardStore(await deps.resolveDir(project.userId, project.projectId))

  /** A named owner; an unknown one is the caller's to fix. */
  function resolveAssignment(reference: string | null | undefined): Assignment | undefined {
    if (reference === undefined) return undefined
    if (reference === null) return { agentId: null, assignee: null }
    const owner = resolveOwner(reference)
    if (owner) return owner
    throw new BoardRefusal(
      400,
      'owner_unknown',
      `No owner "${reference}". A card is assigned to "agent" (the project's agent) or "user" (the person).`,
    )
  }

  const announce = (
    project: BoardProject,
    type: 'task.created' | 'task.updated',
    task: KanbanTask,
  ) => ({ type, projectId: project.projectId, task }) satisfies BoardEvent

  return {
    async read(project: BoardProject): Promise<KanbanBoard> {
      return (await storeOf(project)).read()
    },

    async get(project: BoardProject, id: string): Promise<KanbanTask> {
      return requireTask(await (await storeOf(project)).read(), id)
    },

    async create(
      project: BoardProject,
      raw: CreateKanbanTaskRequest,
      origin: KanbanOrigin,
    ): Promise<KanbanTask> {
      const input = parseInput(createKanbanTaskSchema, raw)
      const assignment = resolveAssignment(input.agent) ?? {
        agentId: null,
        assignee: null,
      }
      const created = await (
        await storeOf(project)
      ).update((board) => {
        const { board: next, task } = createTask(
          board,
          {
            title: input.title,
            description: input.description ?? '',
            status: input.status ?? 'backlog',
            kind: input.kind ?? 'task',
            parentTaskId: input.parentTaskId ?? null,
            dependsOn: input.dependsOn ?? [],
            attachedPaths: input.attachedPaths ?? [],
            labels: input.labels ?? [],
            priority: input.priority ?? 0,
            subtasks: input.subtasks ?? [],
          },
          assignment,
          origin,
          now(),
        )
        return { board: next, events: [announce(project, 'task.created', task)], result: task }
      })
      return created
    },

    async update(
      project: BoardProject,
      id: string,
      raw: UpdateKanbanTaskRequest,
      actor: KanbanActor,
    ): Promise<KanbanTask> {
      const { expectedUpdatedAt, agent, ...patch } = parseInput(updateKanbanTaskSchema, raw)
      const assignment = resolveAssignment(agent)
      return (await storeOf(project)).update((board) => {
        const { board: next, task } = updateTask(
          board,
          id,
          patch,
          {
            actor,
            ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
            ...(assignment ? { assignment } : {}),
          },
          now(),
        )
        return { board: next, events: [announce(project, 'task.updated', task)], result: task }
      })
    },

    async move(project: BoardProject, moves: readonly KanbanMove[], actor: KanbanActor) {
      return (await storeOf(project)).update((board) => {
        const { board: next, tasks } = applyMoves(board, moves, actor, now())
        return {
          board: next,
          events: tasks.map((task) => announce(project, 'task.updated', task)),
          result: tasks,
        }
      })
    },

    async remove(project: BoardProject, id: string): Promise<void> {
      await (
        await storeOf(project)
      ).update((board) => {
        const { board: next, pruned } = removeTask(board, id, now())
        return {
          board: next,
          events: [
            { type: 'task.deleted', projectId: project.projectId, taskId: id } satisfies BoardEvent,
            ...pruned.map((task) => announce(project, 'task.updated', task)),
          ],
          result: undefined,
        }
      })
    },

    async take(
      project: BoardProject,
      id: string,
      taker: { agentId: string; assignee: string },
    ): Promise<KanbanTask> {
      return (await storeOf(project)).update((board) => {
        const { board: next, task } = takeTask(board, id, taker, now())
        return { board: next, events: [announce(project, 'task.updated', task)], result: task }
      })
    },

    /** Follow one board's changes; resolves once the project's ownership was checked. */
    async subscribe(
      project: BoardProject,
      listener: (event: BoardEvent) => void,
    ): Promise<() => void> {
      return (await storeOf(project)).subscribe(listener)
    },
  }
}

export type BoardService = ReturnType<typeof createBoardService>
