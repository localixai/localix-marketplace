import { useDockerContainerTab } from './model/useDockerContainerTab'
import { DockerContainerContent } from './ui/DockerContainerContent'
import { DockerContainerHeader } from './ui/DockerContainerHeader'

/** Live Docker container detail with target-scoped data and panel-aware polling. */
export function DockerContainerTab({
  projectId,
  active = true,
  containerId,
  name,
}: {
  /** The project this tab belongs to (its work item's), never the one on screen. */
  projectId: string
  active?: boolean
  containerId: string
  name: string
}) {
  const model = useDockerContainerTab({
    active,
    containerId,
    name,
  })
  // No ground coat: the hosting pane already paints one, and under the host's macOS glass theme
  // the ground tokens carry alpha — a second pane-sized coat compounds into an opaque slab.
  return (
    <div className="@container flex h-full flex-col">
      <DockerContainerHeader
        projectId={projectId}
        model={model}
        containerId={containerId}
        fallbackName={name}
      />
      <DockerContainerContent model={model} fallbackName={name} />
    </div>
  )
}
