import { expect, test } from 'bun:test'

import type {
  MiniAppUiHost,
  UiAnchorContribution,
  WorkItemKindContribution,
} from '@localixai/mini-app-sdk/ui'
import { podUri, workloadUri } from '../backend/resource-uris'
import { registerKubernetesContributions } from './register'

test('live Kubernetes tabs stay transient and open from their resource links', () => {
  const workItems: WorkItemKindContribution[] = []
  const anchors: UiAnchorContribution[] = []
  const noop = { register: () => {} }
  const host = {
    workItems: { register: (item: WorkItemKindContribution) => workItems.push(item) },
    railSections: noop,
    railViewlets: noop,
    search: noop,
    anchors: {
      register: (anchor: UiAnchorContribution) => {
        anchors.push(anchor)
        return true
      },
    },
    resourceRefIcons: noop,
    fileEditors: noop,
    fileFormats: noop,
  } as unknown as MiniAppUiHost

  registerKubernetesContributions(host)

  for (const kind of ['devops:kubernetes-pod', 'devops:kubernetes-resource']) {
    const item = workItems.find((candidate) => candidate.kind === kind)
    expect(item?.restorable).toBe(false)
    // Project kinds: a pod tab shells into its project's terminal; a resource tab opens pods there.
    expect(item?.scope).toBeUndefined()
  }

  expect(anchors[0]?.resolve('localix://resource/k8s/cluster-a/prod/api-0')).toMatchObject({
    kind: 'work-item',
    workKind: 'devops:kubernetes-pod',
    payload: { podName: 'api-0', namespace: 'prod', context: 'cluster-a' },
  })
  expect(anchors[0]?.resolve('localix://resource/k8s/cluster-a/prod/deployment/api')).toMatchObject(
    {
      kind: 'work-item',
      workKind: 'devops:kubernetes-resource',
      payload: { resourceKind: 'deployment', name: 'api', namespace: 'prod' },
    },
  )
  expect(anchors[0]?.resolve('localix://resource/k8s/cluster-a/node')).toMatchObject({
    kind: 'work-item',
    workKind: 'devops:workspace',
    id: 'devops:workspace',
    payload: { area: 'kubernetes', kubernetesResource: 'nodes' },
  })
  expect(anchors[0]?.resolve('localix://resource/k8s/cluster-a/node/worker-1')).toMatchObject({
    kind: 'work-item',
    workKind: 'devops:kubernetes-resource',
    payload: { resourceKind: 'node', name: 'worker-1' },
  })

  // A namespace or pod whose name equals a marker word is percent-encoded by `podUri`, so only
  // the raw segments can tell a marker from a value: these must open a pod, not a node or a
  // deployment tab.
  const resolve = (uri: string) => anchors[0]?.resolve(uri)
  expect(resolve(podUri('cluster-a', 'node', 'deployment'))).toMatchObject({
    workKind: 'devops:kubernetes-pod',
    payload: { podName: 'deployment', namespace: 'node', context: 'cluster-a' },
  })
  expect(resolve(podUri('cluster-a', 'prod', 'service'))).toMatchObject({
    workKind: 'devops:kubernetes-pod',
    payload: { podName: 'service', namespace: 'prod' },
  })
  expect(resolve(workloadUri('cluster-a', 'node', 'deployment', 'node'))).toMatchObject({
    workKind: 'devops:kubernetes-resource',
    payload: { resourceKind: 'deployment', name: 'node', namespace: 'node' },
  })
})
