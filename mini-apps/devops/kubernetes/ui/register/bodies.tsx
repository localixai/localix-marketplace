/**
 * WorkItem body adapters for the Kubernetes tabs: they read the generic `payload`
 * and hand each tab its own typed props. Kept apart from `register.tsx` so that
 * file stays a list of what this provider contributes.
 */
import { lazy } from 'react'

import type { WorkItemLike } from '@localixai/mini-app-sdk/ui'
import { useWorkItemProjectId } from '@localixai/mini-app-sdk/ui/work-item-project'
import { EmptyHint } from '@localixai/kit/empty-hint'
import type { KubeNode, KubePod, KubeResourceKind } from '../../backend/contracts'

const KubernetesPodTab = lazy(() =>
  import('../ui/KubernetesPodTab').then((m) => ({ default: m.KubernetesPodTab })),
)

const KubernetesResourceTab = lazy(() =>
  import('../ui/KubernetesResourceTab').then((m) => ({
    default: m.KubernetesResourceTab,
  })),
)

const KubernetesNodeTab = lazy(() =>
  import('../ui/KubernetesNodeTab').then((m) => ({ default: m.KubernetesNodeTab })),
)

/**
 * Adapt the generic WorkItem body props to the pod tab's own props.
 *
 * Both Kubernetes kinds are project kinds — a pod tab's Exec shells into a project's terminal, and
 * a node/deployment/service tab opens pod tabs — so each acts for the project the host says it
 * belongs to. Without one there is no terminal and nowhere to open into.
 */
export function KubernetesPodBody({ item, visible }: { item: WorkItemLike; visible: boolean }) {
  const projectId = useWorkItemProjectId()
  if (!projectId) return <EmptyHint>Open this pod in a project.</EmptyHint>
  return (
    <KubernetesPodTab
      key={item.id}
      active={visible}
      projectId={projectId}
      tabId={item.id}
      podName={(item.payload?.podName as string) ?? item.title}
      namespace={(item.payload?.namespace as string) ?? ''}
      context={item.payload?.context as string | undefined}
      initialPod={item.payload?.pod as KubePod | undefined}
    />
  )
}

/** Adapt the generic WorkItem body props to the node or deployment/service tab. */
export function KubernetesResourceBody({
  item,
  visible,
}: {
  item: WorkItemLike
  visible: boolean
}) {
  const projectId = useWorkItemProjectId()
  if (!projectId) return <EmptyHint>Open this resource in a project.</EmptyHint>
  if (item.payload?.resourceKind === 'node') {
    return (
      <KubernetesNodeTab
        key={item.id}
        active={visible}
        name={(item.payload?.name as string) ?? item.title}
        context={item.payload?.context as string | undefined}
        initialNode={item.payload?.node as KubeNode | undefined}
        />
    )
  }
  return (
    <KubernetesResourceTab
      key={item.id}
      active={visible}
      resourceKind={(item.payload?.resourceKind as KubeResourceKind) ?? 'deployment'}
      name={(item.payload?.name as string) ?? item.title}
      namespace={(item.payload?.namespace as string) ?? ''}
      context={item.payload?.context as string | undefined}
    />
  )
}
