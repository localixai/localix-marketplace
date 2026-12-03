import type { KubeNode, KubePod, KubeResourceKind } from '../../backend/contracts'
import { miniAppWorkspace } from '@localixai/mini-app-sdk/ui/runtime'
import { podTabWorkItemId, resourceTabWorkItemId } from './watchPace'

/*
 * Every Kubernetes tab is a PROJECT kind, opened in the project it was asked from (`projectId`). A
 * pod tab's Exec opens a shell in that project's terminal, and a node/deployment/service tab opens
 * pod tabs in turn; a tab that belonged to no project did both in whichever was on screen.
 */

/**
 * Open (or focus) a pod's details + describe + logs center tab. This feature owns
 * the `kubernetes-pod` WorkItemKind + its tab-id formula (`podTabWorkItemId`, the
 * single source shared with the tab body + close-cleanup), so re-opening focuses
 * the existing tab. Routed through the generic `miniAppWorkspace.openWorkItem` seam.
 */
export function openKubernetesPodTab(
  projectId: string,
  podName: string,
  namespace: string,
  context?: string,
  initialPod?: KubePod,
): void {
  miniAppWorkspace.openWorkItem({
    workKind: 'devops:kubernetes-pod',
    id: podTabWorkItemId(context, namespace, podName),
    title: podName,
    scope: projectId,
    payload: {
      podName,
      namespace,
      context,
      ...(initialPod ? { pod: initialPod } : {}),
    },
  })
}

/** Open (or focus) a deployment/service describe + events tab (sibling of the pod tab). */
export function openKubernetesResourceTab(
  projectId: string,
  resourceKind: KubeResourceKind,
  name: string,
  namespace: string,
  context?: string,
): void {
  miniAppWorkspace.openWorkItem({
    workKind: 'devops:kubernetes-resource',
    id: resourceTabWorkItemId(resourceKind, context, namespace, name),
    title: name,
    scope: projectId,
    payload: { resourceKind, name, namespace, context },
  })
}

/** Open or focus a cluster-scoped node detail using the existing resource work-item kind. */
export function openKubernetesNodeTab(projectId: string, node: KubeNode, context?: string): void {
  openKubernetesNodeTabByName(projectId, node.name, context, node)
}

/** Open a node relation when only its name is known; the detail tab resolves it live. */
export function openKubernetesNodeTabByName(
  projectId: string,
  name: string,
  context?: string,
  initialNode?: KubeNode,
): void {
  miniAppWorkspace.openWorkItem({
    workKind: 'devops:kubernetes-resource',
    id: `devops:kubernetes-node:${encodeURIComponent(context || 'current')}:${encodeURIComponent(name)}`,
    title: name,
    scope: projectId,
    payload: {
      resourceKind: 'node',
      name,
      namespace: '',
      context,
      ...(initialNode ? { node: initialNode } : {}),
    },
  })
}
