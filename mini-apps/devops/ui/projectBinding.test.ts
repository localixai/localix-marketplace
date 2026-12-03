/**
 * Every DevOps open and shell names the project it acts for.
 *
 * The mini app's tabs used to be global and its terminal spawns passed `projectId: null`, which the
 * host read as "the one on screen": a container tab kept for project A opened its Exec shell in
 * project B, and a pod clicked in a workspace kept for project A opened in project B. The project
 * is now an argument of each door, so these pin that the argument is what reaches the host.
 */

import { afterEach, describe, expect, test } from 'bun:test'
import {
  bindMiniAppUiRuntime,
  type MiniAppUiRuntime,
  type MiniAppWorkItemRequest,
} from '@localixai/mini-app-sdk/ui/runtime'
import { recordingMiniAppUiHost } from '@localixai/mini-app-sdk/ui/testing'
import type { WorkItemKindContribution } from '@localixai/mini-app-sdk/ui'

import { openDockerContainerTab, openDockerResourceTab } from '../docker/ui/model/openTab'
import { execIntoContainer } from '../docker/ui/model/execCommand'
import { spawnInTerminal } from '../docker/ui/model/terminalSpawn'
import { registerDockerContributions } from '../docker/ui/register'
import {
  openKubernetesNodeTabByName,
  openKubernetesPodTab,
  openKubernetesResourceTab,
} from '../kubernetes/ui/model/openTab'
import { registerKubernetesContributions } from '../kubernetes/ui/register'

const opened: MiniAppWorkItemRequest[] = []
const spawned: Array<{ command: string; projectId: string; title?: string }> = []
let unbind: (() => void) | undefined

function bind() {
  unbind = bindMiniAppUiRuntime({
    workspace: { openWorkItem: (request: MiniAppWorkItemRequest) => opened.push(request) },
    terminal: {
      spawnCommand: async (request: { command: string; projectId: string; title?: string }) => {
        spawned.push(request)
        return { terminalId: 't-1' }
      },
    },
  } as unknown as MiniAppUiRuntime)
}

afterEach(() => {
  unbind?.()
  unbind = undefined
  opened.length = 0
  spawned.length = 0
})

describe('DevOps tabs open in the project that asked', () => {
  test('container, pod, workload and node tabs carry the project; Docker resources do not', () => {
    bind()
    openDockerContainerTab('project-a', 'c1', 'api')
    openKubernetesPodTab('project-a', 'web-0', 'default', 'kind')
    openKubernetesResourceTab('project-a', 'deployment', 'web', 'default', 'kind')
    openKubernetesNodeTabByName('project-a', 'node-1', 'kind')
    openDockerResourceTab({
      kind: 'volume',
      resource: { name: 'data', driver: 'local', scope: 'local' } as never,
    })

    expect(opened.map((request) => [request.workKind, request.scope])).toEqual([
      ['devops:docker-container', 'project-a'],
      ['devops:kubernetes-pod', 'project-a'],
      ['devops:kubernetes-resource', 'project-a'],
      ['devops:kubernetes-resource', 'project-a'],
      ['devops:docker-resource', null],
    ])
  })

  test('a shell opens in the named project’s terminal, never an unbound one', async () => {
    bind()
    await spawnInTerminal('project-a', 'docker compose up -d', 'compose up')
    await execIntoContainer('project-b', 'c1', 'api')

    expect(spawned.map((request) => request.projectId)).toEqual(['project-a', 'project-b'])
  })

  test('only the Docker resource kind is registered app-level', () => {
    const { host, registrations } = recordingMiniAppUiHost()
    registerDockerContributions(host)
    registerKubernetesContributions(host)

    const scopes = Object.fromEntries(
      (registrations.workItems as WorkItemKindContribution[]).map((kind) => [
        kind.kind,
        kind.scope ?? 'project',
      ]),
    )
    expect(scopes).toEqual({
      'devops:docker-container': 'project',
      'devops:docker-resource': 'global',
      'devops:kubernetes-pod': 'project',
      'devops:kubernetes-resource': 'project',
    })
  })
})
