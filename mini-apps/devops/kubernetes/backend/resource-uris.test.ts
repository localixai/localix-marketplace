import { describe, expect, test } from 'bun:test'
import { resolveKubernetesAnchor } from '../ui/register/anchor'
import { nodeUri, podUri, workloadUri } from './resource-uris'

describe('k8s resource links', () => {
  test('pods, workloads and nodes each have their own shape', () => {
    expect(podUri('prod', 'apps', 'web-1')).toBe('localix://resource/k8s/prod/apps/web-1')
    expect(workloadUri('prod', 'apps', 'deployment', 'web')).toBe(
      'localix://resource/k8s/prod/apps/deployment/web',
    )
    expect(workloadUri('prod', 'apps', 'service', 'web-svc')).toBe(
      'localix://resource/k8s/prod/apps/service/web-svc',
    )
    expect(nodeUri('prod', 'node-1')).toBe('localix://resource/k8s/prod/node/node-1')
  })

  test('dynamic segments are canonical and cannot collide with grammar markers', () => {
    expect(podUri('prod/us', 'node', 'deployment')).toBe(
      'localix://resource/k8s/prod%2Fus/%6Eode/%64eployment',
    )
    expect(workloadUri('prod/us', 'apps team', 'deployment', 'web/api')).toBe(
      'localix://resource/k8s/prod%2Fus/apps%20team/deployment/web%2Fapi',
    )
    expect(nodeUri('prod/us', 'node/a')).toBe('localix://resource/k8s/prod%2Fus/node/node%2Fa')
  })

  test('the anchor opens the pod a link names', () => {
    expect(resolveKubernetesAnchor(podUri('prod/us', 'apps team', 'web-0'))).toMatchObject({
      kind: 'work-item',
      workKind: 'devops:kubernetes-pod',
      payload: { podName: 'web-0', namespace: 'apps team', context: 'prod/us' },
    })
  })
})
