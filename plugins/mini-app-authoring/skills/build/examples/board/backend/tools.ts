import type {
  AgentToolExecutionContext,
  Collection,
  MiniAppContext,
} from '@localixai/mini-app-sdk/backend'
import { STAGES, STAGE_LABEL, cardInputSchema, describeForAgent, type Card } from '../shared/model'
import type { cardsSpec } from './cards'

type Cards = Collection<Card, (typeof cardsSpec)['input']['shape']>

/**
 * The agent's tools. Every one acts on the board of the project the call runs in: a project
 * collection is addressed by `{ projectId }`, which the host hands each call in `context.project`.
 * A tool never remembers a project itself (no module variable): `register` runs more than once.
 *
 * Rules every tool here keeps:
 * - Writes are `mutates: true` and classified `host` (the app's own data).
 * - `isError: true` only for a call that did nothing because the input was wrong.
 * - The answer says what changed and shows the whole board, so the agent can tell the person in
 *   one sentence.
 */
export function createTools(ctx: MiniAppContext, cards: Cards) {
  const { z } = ctx
  const write = { mutates: true, classify: () => ({ effect: 'host' as const }) } as const
  const read = { mutates: false } as const

  /** The project's id, or `null` when the call runs outside one and there is no board to act on. */
  const projectOf = (context: AgentToolExecutionContext | undefined) =>
    context?.project?.id || null
  const noProject = { content: 'The board lives in a project; there is none here.', isError: true }
  const unknownCard = {
    content: 'No card has that id. Read example_board_show for the ids.',
    isError: true,
  }
  const board = async (projectId: string) => describeForAgent(await cards.list({ projectId }))

  return [
    ctx.defineTool({
      ...read,
      name: 'example_board_show',
      label: 'Show the board',
      description:
        "Read the project's board: every column with its cards, their ids and the totals.",
      inputSchema: z.object({}),
      async execute(_toolCallId, _input, _signal, _onUpdate, context) {
        const projectId = projectOf(context)
        if (!projectId) return noProject
        return { content: await board(projectId) }
      },
    }),
    ctx.defineTool({
      ...write,
      name: 'example_board_add_card',
      label: 'Add a card',
      description:
        "Add one card to the project's board; it starts in the Backlog unless a stage is given. Answers with the whole board.",
      // The shared schema with descriptions added: the agent is shown the limits the board keeps.
      inputSchema: cardInputSchema.extend({
        title: cardInputSchema.shape.title.describe('What the work is, in a few words.'),
        points: cardInputSchema.shape.points.describe('Effort estimate, a whole number of points.'),
        due: cardInputSchema.shape.due.describe('The day it is due, YYYY-MM-DD.'),
      }),
      async execute(_toolCallId, input, _signal, _onUpdate, context) {
        const projectId = projectOf(context)
        if (!projectId) return noProject
        const card = await cards.add(input, { projectId })
        return {
          content: `Added "${card.title}" to ${STAGE_LABEL[card.stage]}.\n${await board(projectId)}`,
        }
      },
    }),
    ctx.defineTool({
      ...write,
      name: 'example_board_move_card',
      label: 'Move a card',
      description:
        'Move one card to a stage by its id. An open board shows the card slide across at once. Answers with the whole board.',
      inputSchema: z.object({
        id: z.string().min(1).describe("The card's id, from example_board_show."),
        stage: z.enum(STAGES),
      }),
      async execute(_toolCallId, { id, stage }, _signal, _onUpdate, context) {
        const projectId = projectOf(context)
        if (!projectId) return noProject
        const card = await cards.get(id, { projectId })
        if (!card) return unknownCard
        // Already there is not a mistake, and nothing needs writing: say so and show the board.
        if (card.stage === stage) {
          return { content: `"${card.title}" is already in ${STAGE_LABEL[stage]}.` }
        }
        await cards.update(id, { stage }, { projectId })
        return {
          content: `Moved "${card.title}" from ${STAGE_LABEL[card.stage]} to ${STAGE_LABEL[stage]}.\n${await board(projectId)}`,
        }
      },
    }),
  ]
}
