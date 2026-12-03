/**
 * Where the agent's collection edits and sends reach the workspace screens. The backend pushes each
 * of the user's commands on one stream with the project the agent worked in
 * (`backend/workspace-stream.ts`); every listener gets every command and decides for itself.
 *
 * A "something changed" refresh is safe from any project, since the listener re-reads its OWN
 * project's collection, while a per-request fact (the agent is sending this one) is matched
 * against the listener's project by the listener. Dropping another project's commands here would
 * leave a workspace in the background stale until it is next opened.
 */
import { createRealtimeFeed } from '@localixai/mini-app-sdk/ui/realtime-feed'
import {
  API_WORKSPACE_FRAME_TAG,
  API_WORKSPACE_SUBSCRIBE,
  API_WORKSPACE_UNSUBSCRIBE,
  parseApiWorkspaceFrame,
  type ApiWorkspaceCommand,
} from '../../backend/collection-command'

/** A command and the project whose agent issued it. */
type Listener = (command: ApiWorkspaceCommand, projectId: string) => void
const listeners = new Set<Listener>()

/** One frame of the workspace stream: a valid command reaches every listener; others drop. */
export function handleApiWorkspaceFrame(json: string): void {
  const frame = parseApiWorkspaceFrame(JSON.parse(json))
  if (!frame) return
  for (const listener of Array.from(listeners)) listener(frame.command, frame.projectId)
}

/** One stream per page, keyed by nothing: the backend sends the socket user's commands. */
const workspaceFeed = createRealtimeFeed<'workspace', string>({
  tag: API_WORKSPACE_FRAME_TAG,
  subscribe: () => ({ t: API_WORKSPACE_SUBSCRIBE }),
  unsubscribe: () => ({ t: API_WORKSPACE_UNSUBSCRIBE }),
  decode: (json) => json,
})

let initialized = false

/** Once per page: the workspace follows the agent's edits for the life of the app. */
export function initApiWorkspaceCommands(): void {
  if (initialized) return
  initialized = true
  workspaceFeed.follow('workspace', { frame: handleApiWorkspaceFrame })
}

export function subscribeApiWorkspaceCommands(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}
