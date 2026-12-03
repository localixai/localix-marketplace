import { defineCollection } from '@localixai/mini-app-sdk/backend'
import { REQUESTS, requestInputSchema, savedRequestSchema } from '../shared/model'

/**
 * The saved requests. `scope: 'project'` keeps one list per project, in the app's folder for that
 * project: a route reads the project from the request (`c.env.projectId`), and a tool reaches its
 * own project's list with `{ projectId: context.project.id }`.
 */
export const requestsSpec = defineCollection({
  name: REQUESTS,
  item: savedRequestSchema,
  input: requestInputSchema,
  // Defaults live here, not in the input schema: a change keeps every field it does not send.
  create: (input, { id, now }) => ({
    id,
    name: input.name,
    method: input.method,
    url: input.url,
    headers: input.headers ?? [],
    body: input.body ?? '',
    createdAt: now.toISOString(),
  }),
  scope: 'project',
  limit: 500,
})
