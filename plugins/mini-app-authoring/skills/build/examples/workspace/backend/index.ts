import {
  createMiniApp,
  type MiniAppContext,
  type MiniAppRegistration,
} from '@localixai/mini-app-sdk/backend'
import { requestsSpec } from './requests'
import { createTools } from './tools'

/**
 * The backend: the project's requests and the agent's tools. `createMiniApp` wires the
 * collection's routes (`/rpc/example-workspace/requests`, the project from the request) and the
 * feed that updates the breadcrumb badge when the agent saves.
 *
 * `register(ctx)` runs more than once (for the backend, and again for the tools): keep state in
 * collections, never in a module variable.
 */
export function register(ctx: MiniAppContext): MiniAppRegistration {
  const app = createMiniApp(ctx)
  const requests = app.collection(requestsSpec)
  return app.registration({ tools: createTools(ctx, requests) })
}
