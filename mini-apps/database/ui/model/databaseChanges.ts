/**
 * Where the agent's writes reach the workbench — `shared/database-changes.ts` says why this is a
 * push rather than a poll. Each change re-reads exactly the reader it moved, and only a reader
 * someone is showing: `schemaStore.invalidate` re-fetches a schema with subscribers and merely
 * forgets one without, and a hidden table page re-reads when it is next shown.
 *
 * Every change of the user counts, whichever project the agent made it in: connections and schemas
 * belong to the machine, so an agent working in another project still moves what the workbench
 * shows.
 */
import { createRealtimeFeed } from '@localixai/mini-app-sdk/ui/realtime-feed'
import {
  DATABASE_CHANGES_FRAME_TAG,
  DATABASE_CHANGES_SUBSCRIBE,
  DATABASE_CHANGES_UNSUBSCRIBE,
  parseDatabaseChange,
  type DatabaseChange,
} from '../../shared/database-changes'
import { getConnectionsSnapshot } from './connectionsStore'
import { schemaStore } from './schemaStore'
import { DATABASE_CONNECTIONS, DATABASE_DATA } from './topics'

/** No id means the call named no connection, so every connection it could have used moved. */
const affected = (connectionId?: string): string[] =>
  connectionId ? [connectionId] : getConnectionsSnapshot().connections.map(({ id }) => id)

export function applyDatabaseChange(change: DatabaseChange): void {
  switch (change.type) {
    case 'connections':
      DATABASE_CONNECTIONS.invalidate()
      return
    case 'schema':
      for (const id of affected(change.connectionId)) schemaStore.invalidate(id)
      // A DROP or an ALTER also moves the rows an open table page is showing.
      DATABASE_DATA.invalidate(change.connectionId)
      return
    case 'data':
      DATABASE_DATA.invalidate(change.connectionId)
  }
}

/** One frame of the changes stream: what it names is re-read; anything else is ignored. */
export function applyDatabaseChangeFrame(json: string): void {
  const change = parseDatabaseChange(JSON.parse(json))
  if (change) applyDatabaseChange(change)
}

/** One stream per page, keyed by nothing: the backend sends the socket user's changes. */
const changesFeed = createRealtimeFeed<'changes', string>({
  tag: DATABASE_CHANGES_FRAME_TAG,
  subscribe: () => ({ t: DATABASE_CHANGES_SUBSCRIBE }),
  unsubscribe: () => ({ t: DATABASE_CHANGES_UNSUBSCRIBE }),
  decode: (json) => json,
})

let registered = false

/** Once per page: the workbench follows the agent's writes for the life of the app. */
export function initDatabaseChanges(): void {
  if (registered) return
  registered = true
  changesFeed.follow('changes', { frame: applyDatabaseChangeFrame })
}
