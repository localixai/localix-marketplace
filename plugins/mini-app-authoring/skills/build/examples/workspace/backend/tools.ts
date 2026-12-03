import type { Collection, MiniAppContext } from '@localixai/mini-app-sdk/backend'
import { curlCommand } from '../shared/http'
import {
  SAVE_TOOL,
  asRequest,
  describeForAgent,
  requestInputSchema,
  type SavedRequest,
} from '../shared/model'
import type { requestsSpec } from './requests'

type Requests = Collection<SavedRequest, (typeof requestsSpec)['input']['shape']>

/**
 * The agent's tools, served to the person's agent over MCP. They act on the project the call RUNS
 * in (`context.project.id`), never on a project the person happens to have open, so an agent can
 * only ever touch its own project's requests. Each answer carries what the agent needs to go on:
 * it does not see the badge or the editor.
 */
export function createTools(ctx: MiniAppContext, requests: Requests) {
  const { z } = ctx
  const write = { mutates: true, classify: () => ({ effect: 'host' as const }) } as const
  const read = { mutates: false } as const
  const projectOf = (context: { project?: { id: string } } | undefined) => {
    const projectId = context?.project?.id
    return projectId ? { userId: ctx.userId, projectId } : null
  }
  const noProject = {
    content: 'This tool works inside a project; this call has none.',
    isError: true,
  }

  return [
    ctx.defineTool({
      ...write,
      name: SAVE_TOOL,
      label: 'Save a request',
      description:
        'Save one HTTP request to this project: a name, the method, the URL, optional headers ("Name: value") and body. The person can run it with curl from the requests badge in the project\'s breadcrumb.',
      inputSchema: requestInputSchema.extend({
        name: requestInputSchema.shape.name.describe('What the request does, in a few words.'),
      }),
      async execute(_toolCallId, input, _signal, _onUpdate, context) {
        const where = projectOf(context)
        if (!where) return noProject
        const saved = await requests.add(input, where)
        const all = await requests.list(where)
        return { content: `Saved "${saved.name}".\n${describeForAgent(all)}` }
      },
    }),
    ctx.defineTool({
      ...read,
      name: 'example_workspace_list_requests',
      label: 'List requests',
      description: 'Read this project’s saved requests with their ids.',
      inputSchema: z.object({}),
      async execute(_toolCallId, _input, _signal, _onUpdate, context) {
        const where = projectOf(context)
        if (!where) return noProject
        return { content: describeForAgent(await requests.list(where)) }
      },
    }),
    ctx.defineTool({
      ...read,
      name: 'example_workspace_curl_request',
      label: 'Show the curl command',
      description:
        'Read the curl command for a saved request by its id, to run it yourself or hand it to the person.',
      inputSchema: z.object({ id: z.string().min(1) }),
      async execute(_toolCallId, { id }, _signal, _onUpdate, context) {
        const where = projectOf(context)
        if (!where) return noProject
        const found = await requests.get(id, where)
        if (!found) return notFound
        return { content: curlCommand(asRequest(found)) }
      },
    }),
    ctx.defineTool({
      ...write,
      name: 'example_workspace_remove_request',
      label: 'Remove a request',
      description: 'Remove one saved request by its id.',
      inputSchema: z.object({ id: z.string().min(1) }),
      async execute(_toolCallId, { id }, _signal, _onUpdate, context) {
        const where = projectOf(context)
        if (!where) return noProject
        if (!(await requests.remove(id, where))) return notFound
        return { content: `Removed it.\n${describeForAgent(await requests.list(where))}` }
      },
    }),
  ]
}

const notFound = {
  content: 'No saved request has that id. Read example_workspace_list_requests for the ids.',
  isError: true,
}
