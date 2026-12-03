import type { AgentToolExecutionContext, MiniAppContext } from '@localixai/mini-app-sdk/backend'

import { AGENT_TARGET_STATUSES, HUMAN_ASSIGNEE_ID, resolveOwner } from '../shared/rules'
import { BoardRefusal } from '../shared/errors'
import { classifyKanbanCall } from './call-class'
import { KANBAN_ACTIONS, KANBAN_TOOL, slimTask, type KanbanToolDetails } from '../shared/tool'
import type { KanbanStatus, KanbanTask } from '../shared/contracts'
import {
  describeBoard,
  describeTask,
  resolveDependencies,
  resolveTaskReference,
  taskBrief,
} from './describe'
import { createCards } from './tool-create'
import { completeCard } from './tool-complete'
import type { BoardProject, BoardService } from './service'
import { refuseOwnedMove, refuseUnreadFields, reviseChecklist } from './tool-input'

type Result = { content: string; details?: KanbanToolDetails; isError?: boolean }

/**
 * The agent's side of the board — ONE tool, `kanban`, whose `action` says what it does.
 *
 * Every action acts on the board of the project the call RUNS in (the project the host names in
 * the call's context), so an agent in one project can never touch another project's board. A card
 * is owned by the project's agent or by the person; `take` assigns it to the agent, and a card the
 * person owns waits for them.
 *
 * The board is passive: no action starts a run, wakes an agent or starts a conversation. Who does
 * a card's work is the agent's decision, made with its own tools.
 */

const LIST_CAP = 50

export function createKanbanTools(ctx: MiniAppContext, boards: BoardService) {
  const z = ctx.z
  const createEntry = z.object({
    title: z.string().describe('The card title.'),
    description: z.string().optional(),
    agent: z
      .string()
      .optional()
      .describe('"agent" to assign the project’s agent, "user" for the person.'),
    kind: z.enum(['epic', 'task']).optional(),
    parent: z.string().optional().describe('The epic this task belongs to (id or title).'),
    depends_on: z
      .array(z.string())
      .optional()
      .describe('Cards that must be done first: ids, or exact titles of EARLIER batch entries.'),
    priority: z.number().int().min(-2).max(2).optional(),
    items: z.array(z.string()).optional().describe('Checklist items.'),
  })
  const inputSchema = z.object({
    action: z.enum(KANBAN_ACTIONS),
    task_id: z.string().optional().describe('The card: its id or exact title.'),
    query: z.string().optional().describe('For "search": words every match contains.'),
    title: z.string().optional(),
    description: z.string().optional(),
    agent: z
      .string()
      .optional()
      .describe('"agent" to assign the project’s agent, "user" for the person.'),
    kind: z.enum(['epic', 'task']).optional(),
    parent: z.string().optional().describe('The epic the card belongs to (id or title).'),
    status: z
      .enum(AGENT_TARGET_STATUSES as [KanbanStatus, ...KanbanStatus[]])
      .optional()
      .describe(
        'For "update": backlog, ready or cancelled. take, complete and block own the rest.',
      ),
    depends_on: z.array(z.string()).optional(),
    priority: z.number().int().min(-2).max(2).optional(),
    note: z.string().optional().describe('For "block": the concrete obstacle.'),
    items: z
      .array(z.union([z.string(), z.object({ text: z.string(), done: z.boolean() })]))
      .optional()
      .describe(
        'For "update": the whole checklist, in order. A plain string keeps an existing item’s tick; { text, done } sets it.',
      ),
    sort_order: z.number().optional(),
    items_done: z
      .boolean()
      .optional()
      .describe('For "complete": every checklist item is finished; tick them all as it completes.'),
    creates: z
      .array(createEntry)
      .optional()
      .describe('For "create": an ordered batch, prerequisites first.'),
  })
  type Input = ReturnType<typeof inputSchema.parse>
  /** The actions that name one card; `list`, `search` and `create` are answered before them. */
  type CardAction = Exclude<Input['action'], 'list' | 'search' | 'create'>

  const projectOf = (context: AgentToolExecutionContext | undefined): BoardProject => {
    const projectId = context?.project?.id
    if (!projectId)
      throw new BoardRefusal(400, 'no_board', 'The board belongs to a project; this call has none.')
    return { userId: ctx.userId, projectId }
  }

  async function onTask(project: BoardProject, action: CardAction, input: Input): Promise<Result> {
    if (!input.task_id) throw new BoardRefusal(400, 'task_required', `${action} requires task_id.`)
    const board = await boards.read(project)
    const task = resolveTaskReference(board.tasks, input.task_id)
    if ((action === 'take' || action === 'complete') && task.agentId === HUMAN_ASSIGNEE_ID)
      throw new BoardRefusal(
        409,
        'human_card',
        `${task.id} is assigned to the person; it waits for them.`,
      )
    const done = (content: string, written: KanbanTask): Result => ({
      content,
      details: { projectId: project.projectId, task: written },
    })
    switch (action) {
      case 'detail':
        return done(taskBrief(task, board), task)
      case 'delete':
        await boards.remove(project, task.id)
        return { content: `Deleted ${task.id}.`, details: { projectId: project.projectId } }
      case 'reorder':
        if (input.sort_order === undefined)
          throw new BoardRefusal(400, 'sort_order_required', 'reorder requires sort_order.')
        return done(
          `Reordered ${task.id}.`,
          await boards.update(project, task.id, { sortOrder: input.sort_order }, 'agent'),
        )
      case 'take': {
        // The board's one agent owner: whichever agent works in this project's chat.
        const taken = await boards.take(project, task.id, resolveOwner('agent')!)
        return done(`Took ${task.id}. Do the work directly.`, taken)
      }
      case 'complete':
        return completeCard(boards, project, task, input.items_done === true)
      case 'block': {
        const reason = input.note?.trim()
        if (!reason) throw new BoardRefusal(400, 'note_required', 'block requires note.')
        return done(
          `Blocked ${task.id}.`,
          await boards.update(project, task.id, { status: 'blocked', error: reason }, 'agent'),
        )
      }
      case 'update': {
        refuseOwnedMove(input.status)
        const parent = input.parent ? resolveTaskReference(board.tasks, input.parent) : null
        const handover =
          input.agent !== undefined && (task.status === 'in_progress' || task.status === 'review')
            ? ' If the owner changed, the card went back to ready for its new owner to take.'
            : ''
        const written = await boards.update(
          project,
          task.id,
          {
            ...(input.title !== undefined ? { title: input.title } : {}),
            ...(input.description !== undefined ? { description: input.description } : {}),
            ...(input.agent !== undefined ? { agent: input.agent } : {}),
            ...(input.status !== undefined ? { status: input.status } : {}),
            ...(input.priority !== undefined ? { priority: input.priority } : {}),
            ...(parent ? { parentTaskId: parent.id } : {}),
            ...(input.items ? { subtasks: reviseChecklist(task.subtasks, input.items) } : {}),
            ...(input.depends_on
              ? { dependsOn: resolveDependencies(board.tasks, input.depends_on, task.id) }
              : {}),
          },
          'agent',
        )
        return done(`Updated ${written.id}: ${describeTask(written)}${handover}`, written)
      }
    }
  }

  async function list(project: BoardProject, input: Input): Promise<Result> {
    const board = (await boards.read(project)).tasks
    let tasks = board
    if (input.action === 'search') {
      const terms = input.query?.trim().toLowerCase().split(/\s+/).filter(Boolean) ?? []
      if (!terms.length) throw new BoardRefusal(400, 'query_required', 'search requires query.')
      tasks = tasks.filter((task) =>
        terms.every((term) =>
          `${task.id} ${task.title} ${task.description}`.toLowerCase().includes(term),
        ),
      )
    }
    const visible = tasks.slice(0, LIST_CAP)
    const more =
      tasks.length > visible.length ? `\nShowing ${LIST_CAP} of ${tasks.length} tasks.` : ''
    return {
      content: tasks.length ? `${describeBoard(visible)}${more}` : 'No matching board tasks.',
      details: { projectId: project.projectId, tasks: visible.map(slimTask) },
    }
  }

  return [
    ctx.defineTool({
      name: KANBAN_TOOL,
      label: 'Kanban board',
      description: [
        'Read and edit this project’s task board: epics, tasks, dependencies, checklists, owners and blockers. It is passive — no card state starts work.',
        'Put multi-part, durable work on the board; a small single deliverable needs no card.',
        'take a card before working it yourself (checks dependencies, assigns you, moves it to in_progress); complete it when done, or block it with the concrete obstacle.',
        'For a card a subagent should do, hand it over with the card’s detail as the brief; review the report before you complete or block the card.',
      ].join(' '),
      inputSchema,
      mutates: true,
      classify: classifyKanbanCall,
      async execute(_toolCallId, input, _signal, _onUpdate, context): Promise<Result> {
        try {
          refuseUnreadFields(input)
          const project = projectOf(context)
          if (input.action === 'list' || input.action === 'search')
            return await list(project, input)
          if (input.action === 'create') return await createCards(ctx, boards, project, input)
          return await onTask(project, input.action, input)
        } catch (error) {
          if (error instanceof BoardRefusal) return { content: error.message, isError: true }
          throw error
        }
      },
    }),
  ]
}
