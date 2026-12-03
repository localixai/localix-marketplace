import { lazy, Suspense } from 'react'

import type { FileEditorProps, WorkItemLike } from '@localixai/mini-app-sdk/ui'
import { useWorkItemProjectId } from '@localixai/mini-app-sdk/ui/work-item-project'
import { EmptyHint, LoadingHint } from '@localixai/kit/empty-hint'
import { DIALECT_KIND } from './model/dialects'
import { normalizeDatabaseArea } from './model/databaseView'
import { useConsoleDraftCleanup } from './model/useConsoleDraftCleanup'
import type { ConnectionColor, DbDialect } from './dbClient'
import { readConsoleItem, readTableItem } from './workItemPayload'

/**
 * The WorkItem bodies `registerUi` contributes. Each adapts a restored item's payload to its
 * lazily loaded tab, so registration (register.tsx) stays a list of contributions and the heavy
 * editor surfaces load only when a tab of that kind first opens.
 */

const DbConsoleTab = lazy(() => import('./DbConsoleTab').then((m) => ({ default: m.DbConsoleTab })))
const DbConnectionTab = lazy(() =>
  import('./DbConnectionTab').then((m) => ({ default: m.DbConnectionTab })),
)
const DbTableTab = lazy(() => import('./DbTableTab').then((m) => ({ default: m.DbTableTab })))
const DbDiagramTab = lazy(() => import('./DbDiagramTab').then((m) => ({ default: m.DbDiagramTab })))
/** The non-SQL consoles share one prop shape, so each engine kind maps straight to its tab. */
const ENGINE_CONSOLE_TABS = {
  kv: lazy(() => import('./KvConsoleTab').then((m) => ({ default: m.KvConsoleTab }))),
  document: lazy(() => import('./DocConsoleTab').then((m) => ({ default: m.DocConsoleTab }))),
  search: lazy(() => import('./EsConsoleTab').then((m) => ({ default: m.EsConsoleTab }))),
}
/** The `.sql` file editor takes FileEditorProps as-is, so its lazy tab IS the body. */
export const SqlFileEditorBody = lazy(() =>
  import('./SqlFileTab').then((m) => ({ default: m.SqlFileTab })),
)
const DbFileTab = lazy(() => import('./DbFileTab').then((m) => ({ default: m.DbFileTab })))
const DatabaseWorkspaceLazy = lazy(() =>
  import('./DatabaseWorkspace').then((m) => ({ default: m.DatabaseWorkspace })),
)

/**
 * Every database tab belongs to a project: a console listens for its project's commands, and the
 * other tabs open consoles and tables into theirs. The tab's own project is the only answer — the
 * host provides it — and a tab with none has nothing to act for, so it says so instead of guessing.
 */
const NO_PROJECT = <EmptyHint>Open the database from a project.</EmptyHint>

export function DatabaseWorkspaceBody({ item }: { item: WorkItemLike }) {
  const projectId = useWorkItemProjectId()
  const requestedArea =
    typeof item.payload?.area === 'string' ? normalizeDatabaseArea(item.payload.area) : undefined
  const requestedResourceUri =
    typeof item.payload?.resourceUri === 'string' ? item.payload.resourceUri : undefined
  if (!projectId) return NO_PROJECT
  return (
    <Suspense fallback={<LoadingHint>Opening Database Workspace…</LoadingHint>}>
      <DatabaseWorkspaceLazy
        projectId={projectId}
        requestedArea={requestedArea}
        requestedResourceUri={requestedResourceUri}
      />
    </Suspense>
  )
}

/** App-lifetime lifecycle: drop an extra console's persisted editor draft on tab close. */
export function DatabaseLifecycle() {
  useConsoleDraftCleanup()
  return null
}

/**
 * Render a `db-console` WorkItem to the console surface for its engine kind: the full SQL
 * console for SQL engines, or the KV / document / search console for the non-SQL engines.
 */
export function DbConsoleBody({ item }: { item: WorkItemLike }) {
  const projectId = useWorkItemProjectId()
  const { consoleId, connectionId, dialect, readonly, dbLabel } = readConsoleItem(item)
  const kind = DIALECT_KIND[dialect]
  // The consoles read their project themselves (`useDbConsoleCommands`).
  if (!projectId) return NO_PROJECT
  if (kind !== 'sql') {
    const EngineConsoleTab = ENGINE_CONSOLE_TABS[kind]
    return (
      <EngineConsoleTab
        key={item.id}
        consoleId={consoleId}
        connectionId={connectionId}
        dbLabel={dbLabel}
      />
    )
  }
  return (
    <DbConsoleTab
      key={item.id}
      consoleId={consoleId}
      connectionId={connectionId}
      dialect={dialect}
      readonly={readonly}
      dbLabel={dbLabel}
    />
  )
}

export function DbConnectionBody({ item }: { item: WorkItemLike }) {
  const projectId = useWorkItemProjectId()
  const connectionId = (item.payload?.connectionId as string) ?? ''
  if (!projectId) return NO_PROJECT
  return <DbConnectionTab key={item.id} projectId={projectId} connectionId={connectionId} />
}

/** Render a dedicated table data/structure work item. */
export function DbTableBody({ item }: { item: WorkItemLike }) {
  const projectId = useWorkItemProjectId()
  if (!projectId) return NO_PROJECT
  return <DbTableTab key={item.id} projectId={projectId} {...readTableItem(item)} />
}

export function DbDiagramBody({ item }: { item: WorkItemLike }) {
  const projectId = useWorkItemProjectId()
  const connectionId = (item.payload?.connectionId as string) ?? ''
  if (!projectId) return NO_PROJECT
  return (
    <DbDiagramTab
      key={item.id}
      projectId={projectId}
      connectionId={connectionId}
      connectionName={(item.payload?.connectionName as string) ?? connectionId}
      dialect={(item.payload?.dialect as DbDialect) ?? 'sqlite'}
      readonly={(item.payload?.readonly as boolean) ?? false}
      color={item.payload?.color as ConnectionColor | undefined}
    />
  )
}

/** Adapt the grid's FileEditorProps to the database-file tab's props. */
export function DbFileEditorBody({ path, projectId }: FileEditorProps) {
  return <DbFileTab path={path} projectId={projectId} />
}
