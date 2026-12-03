import type { WsFrameContribution } from '@localixai/mini-app-sdk/backend'

import {
  API_WORKSPACE_FRAME_TAG,
  API_WORKSPACE_SUBSCRIBE,
  API_WORKSPACE_UNSUBSCRIBE,
  type ApiWorkspaceCommand,
  type ApiWorkspaceFrame,
} from './collection-command'

/**
 * The agent's saves and sends, streamed to the user's open workbenches. The tool runs in a backend
 * load of its own, imported afresh for every run, so the listeners live on `globalThis`, keyed by
 * user: a command reaches only its user's sockets, and each frame names its project.
 */

type Listener = (frame: ApiWorkspaceFrame) => void

const GLOBAL_KEY = Symbol.for('localix.mini-app.api.workspace')

function listenersOf(userId: string): Set<Listener> {
  const g = globalThis as { [key: symbol]: Map<string, Set<Listener>> | undefined }
  const byUser = (g[GLOBAL_KEY] ??= new Map())
  let listeners = byUser.get(userId)
  if (!listeners) {
    listeners = new Set()
    byUser.set(userId, listeners)
  }
  return listeners
}

/** Tell the user's open workbenches what an `api_client` call in `projectId` did. */
export function announceApiWorkspaceCommand(
  userId: string,
  projectId: string,
  command: ApiWorkspaceCommand,
): void {
  for (const listener of Array.from(listenersOf(userId))) {
    try {
      listener({ projectId, command })
    } catch {
      /* one closed socket never stops the others */
    }
  }
}

/** Hear every command of one user, each with its project, until the returned stop is called. */
export function followApiWorkspace(userId: string, listener: Listener): () => void {
  const listeners = listenersOf(userId)
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** One stream per socket: every command of the socket's user, each with its project. */
export function createApiWorkspaceFrames(): WsFrameContribution[] {
  return [
    {
      subscribeCommand: API_WORKSPACE_SUBSCRIBE,
      unsubscribeCommand: API_WORKSPACE_UNSUBSCRIBE,
      frameTag: API_WORKSPACE_FRAME_TAG,
      key: () => 'workspace',
      start: (_params, send, { userId }) =>
        followApiWorkspace(userId, (frame) => send(JSON.stringify(frame))),
      stop(handle) {
        ;(handle as () => void)()
      },
    },
  ]
}
