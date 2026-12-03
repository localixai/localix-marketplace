import { describe, expect, test } from 'bun:test'

import type { ApiWorkspaceFrame } from './collection-command'
import { announceApiWorkspaceCommand, createApiWorkspaceFrames } from './workspace-stream'

const command = { type: 'collection_changed', target: 'request', action: 'save' } as const

describe('the agent workspace stream', () => {
  test('a socket hears its own user’s commands, each with its project, until it stops', () => {
    const [stream] = createApiWorkspaceFrames()
    const sent: ApiWorkspaceFrame[] = []
    const handle = stream!.start({}, (json) => sent.push(JSON.parse(json)), { userId: 'ada' })

    announceApiWorkspaceCommand('ada', 'project-a', command)
    announceApiWorkspaceCommand('bob', 'project-b', command)
    stream!.stop(handle)
    announceApiWorkspaceCommand('ada', 'project-a', command)

    expect(sent).toEqual([{ projectId: 'project-a', command }])
  })
})
