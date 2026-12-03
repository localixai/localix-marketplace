/**
 * What the agent's `api_client` calls change, streamed to the open workbenches of the project the
 * call ran in (`workspace-stream.ts`). One contract both sides import, so the names and the shape
 * cannot drift apart.
 */

/** The stream's frame tag: one lowercase letter that is not one of core's own (`r n w c x d`). */
export const API_WORKSPACE_FRAME_TAG = 'h'
export const API_WORKSPACE_SUBSCRIBE = 'api:workspace.subscribe'
export const API_WORKSPACE_UNSUBSCRIBE = 'api:workspace.unsubscribe'

export interface ApiCollectionChangedCommand {
  type: 'collection_changed'
  target: 'request' | 'environment'
  action: string
}

/** Live lifecycle of a saved request sent by the agent. The response itself stays in history. */
export interface ApiRequestSendCommand {
  type: 'request_send'
  name: string
  phase: 'started' | 'completed' | 'failed'
}

export type ApiWorkspaceCommand = ApiCollectionChangedCommand | ApiRequestSendCommand

export function parseApiWorkspaceCommand(value: unknown): ApiWorkspaceCommand | null {
  if (!value || typeof value !== 'object') return null
  const command = value as {
    type?: unknown
    target?: unknown
    action?: unknown
    name?: unknown
    phase?: unknown
  }
  if (
    command.type === 'request_send' &&
    typeof command.name === 'string' &&
    command.name.trim() !== '' &&
    (command.phase === 'started' || command.phase === 'completed' || command.phase === 'failed')
  ) {
    return { type: 'request_send', name: command.name, phase: command.phase }
  }
  if (
    command.type !== 'collection_changed' ||
    (command.target !== 'request' && command.target !== 'environment') ||
    typeof command.action !== 'string'
  )
    return null
  return { type: 'collection_changed', target: command.target, action: command.action }
}

/** One frame of the stream: a command and the project whose agent issued it. */
export interface ApiWorkspaceFrame {
  projectId: string
  command: ApiWorkspaceCommand
}

/** A frame as the UI receives it, or null — anything malformed is ignored. */
export function parseApiWorkspaceFrame(value: unknown): ApiWorkspaceFrame | null {
  if (!value || typeof value !== 'object') return null
  const { projectId, command } = value as { projectId?: unknown; command?: unknown }
  if (typeof projectId !== 'string' || !projectId) return null
  const parsed = parseApiWorkspaceCommand(command)
  return parsed ? { projectId, command: parsed } : null
}
