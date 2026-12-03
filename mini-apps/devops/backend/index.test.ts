import { describe, expect, test } from 'bun:test'
import type { BackendSubsystem } from '@localixai/mini-app-sdk/backend'

import { POD_WATCH_FRAME_TAG } from '../kubernetes/backend/pod-watch-contract'
import { register } from './index'

/** Tags of Studio's own realtime frames: rpc, notifications, workspace, chat, command, store. */
const STUDIO_RESERVED_FRAME_TAGS = ['r', 'n', 'w', 'c', 'x', 'd']

describe('DevOps mini app registration', () => {
  test('owns both providers behind one mini app entrypoint', async () => {
    const contribution = await register()
    const backends: BackendSubsystem[] = Array.isArray(contribution.backend)
      ? contribution.backend
      : contribution.backend
        ? [contribution.backend]
        : []

    expect(backends.map((backend) => backend.id)).toEqual(['devops:docker', 'devops:kubernetes'])
    expect(backends.map((backend) => backend.routeMount?.path)).toEqual([
      '/rpc/docker',
      '/rpc/kubernetes',
    ])
    // The DevOps mini app contributes NO agent tools: `docker_inspect`, `kubernetes_get` and
    // `kubernetes_manage` wrapped verbs of CLIs the agent already drives through `bash`, at
    // ~1.1k tokens of schema per request. Asserted as EMPTY, not merely "not those three",
    // so a re-added tool has to come back through this test.
    expect(contribution.tools).toEqual([])

    for (const backend of backends) {
      await Promise.resolve(backend.onShutdown?.())
    }
  })

  /**
   * The pod watch streamed under `w`, a tag Studio keeps for its own frames: the host refuses a
   * contribution that claims a reserved tag. Docker's and Kubernetes' log follows share `l` (one
   * frame shape, told apart by their commands); every other stream has its own.
   */
  test('no realtime stream uses a tag Studio reserves', async () => {
    const contribution = await register()
    const backends: BackendSubsystem[] = [contribution.backend ?? []].flat()
    const tags = backends.flatMap((backend) => backend.wsFrames ?? []).map((f) => f.frameTag)

    expect(tags.length).toBeGreaterThan(0)
    for (const tag of tags) {
      expect(tag).toHaveLength(1)
      expect(STUDIO_RESERVED_FRAME_TAGS).not.toContain(tag)
    }
    expect(tags).toContain(POD_WATCH_FRAME_TAG)

    for (const backend of backends) {
      await Promise.resolve(backend.onShutdown?.())
    }
  })
})
