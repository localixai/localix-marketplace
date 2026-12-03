import { Play, Send } from 'lucide-react'
import type { ProjectSurfaceProps } from '@localixai/mini-app-sdk/ui'
import { useCollection } from '@localixai/mini-app-sdk/ui/app'
import { WorkItemProjectProvider } from '@localixai/mini-app-sdk/ui/work-item-project'
import { ChipButton } from '@localixai/kit/chip'
import { IconButton } from '@localixai/kit/icon-button'
import {
  Popover,
  PopoverBody,
  PopoverContent,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
} from '@localixai/kit/popover'
import {
  WorkbenchListRow,
  WorkbenchListRowActions,
  WorkbenchListRowMeta,
  WorkbenchListRowText,
} from '@localixai/kit/workbench-list-row'
import { APP, REQUESTS, asRequest, countOf, newestFirst, savedRequestSchema } from '../shared/model'
import type { RequestInput, SavedRequest } from '../shared/model'
import { runRequest } from './terminal'

/**
 * The badge after the project's breadcrumb: how many requests this project has saved, live, and a
 * popover that runs each one. Registered as a `breadcrumb.trailing` project surface, so the host
 * mounts it once for each open project and hands it that `projectId`.
 *
 * A project surface sits outside any tab, so the project comes from its props:
 * `WorkItemProjectProvider` gives `useCollection` (scope `'project'`) the project a tab would
 * have supplied. It renders nothing while the project has no requests — it is extra, never in
 * the way.
 */
export function RequestsBadge({ projectId }: ProjectSurfaceProps) {
  return (
    <WorkItemProjectProvider projectId={projectId}>
      <Badge projectId={projectId} />
    </WorkItemProjectProvider>
  )
}

function Badge({ projectId }: { projectId: string }) {
  const { items } = useCollection<SavedRequest, RequestInput>({
    app: APP,
    name: REQUESTS,
    item: savedRequestSchema,
    scope: 'project',
  })
  if (items.length === 0) return null
  const requests = newestFirst(items)
  return (
    <Popover>
      <PopoverTrigger asChild>
        <ChipButton size="dense" tone="neutral" aria-label={`Saved requests: ${items.length}`}>
          <Send className="size-3" aria-hidden />
          {countOf(items.length)}
        </ChipButton>
      </PopoverTrigger>
      <PopoverContent align="end">
        <PopoverHeader>
          <PopoverTitle>Saved requests</PopoverTitle>
        </PopoverHeader>
        <PopoverBody role="list" aria-label="Saved requests">
          {requests.map((request) => (
            <WorkbenchListRow key={request.id} role="listitem" density="dense">
              <WorkbenchListRowMeta className="w-12 shrink-0 font-mono">
                {request.method}
              </WorkbenchListRowMeta>
              <WorkbenchListRowText title={request.name} />
              <WorkbenchListRowActions aria-label={`${request.name} actions`} visibility="always">
                <IconButton
                  size="sm"
                  aria-label={`Run ${request.name}`}
                  tooltip="Run in terminal"
                  onClick={() => void runRequest(projectId, asRequest(request))}
                >
                  <Play />
                </IconButton>
              </WorkbenchListRowActions>
            </WorkbenchListRow>
          ))}
        </PopoverBody>
      </PopoverContent>
    </Popover>
  )
}
