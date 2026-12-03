import type { WsFrameContribution } from '@localixai/mini-app-sdk/backend'

import {
  DATABASE_CHANGES_FRAME_TAG,
  DATABASE_CHANGES_SUBSCRIBE,
  DATABASE_CHANGES_UNSUBSCRIBE,
  type DatabaseChange,
} from '../shared/database-changes'

/**
 * The agent's writes, sent to the user's open workbenches (`shared/database-changes.ts` says why
 * this is a push). The tool runs in a backend load of its own, imported afresh for every run, so
 * the listeners live on `globalThis`, keyed by user: a change reaches only its user's sockets.
 */

type Listener = (change: DatabaseChange) => void

const GLOBAL_KEY = Symbol.for('localix.mini-app.database.changes')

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

/** Tell the user's open workbenches what a successful tool call moved. */
export function announceDatabaseChange(userId: string, change: DatabaseChange): void {
  for (const listener of Array.from(listenersOf(userId))) {
    try {
      listener(change)
    } catch {
      /* one closed socket never stops the others */
    }
  }
}

/** One stream per socket: every change of the socket's user, whichever project it came from. */
export function createDatabaseChangeFrames(): WsFrameContribution[] {
  return [
    {
      subscribeCommand: DATABASE_CHANGES_SUBSCRIBE,
      unsubscribeCommand: DATABASE_CHANGES_UNSUBSCRIBE,
      frameTag: DATABASE_CHANGES_FRAME_TAG,
      key: () => 'changes',
      start(_params, send, { userId }) {
        const listeners = listenersOf(userId)
        const listener: Listener = (change) => send(JSON.stringify(change))
        listeners.add(listener)
        return () => listeners.delete(listener)
      },
      stop(handle) {
        ;(handle as () => void)()
      },
    },
  ]
}
