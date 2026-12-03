import { describe, expect, test } from 'bun:test'
import { handleApiWorkspaceFrame, subscribeApiWorkspaceCommands } from './collectionEvents'

const frame = (projectId: string, command: unknown) => JSON.stringify({ projectId, command })

describe('agent collection change routing', () => {
  test('delivers every project’s commands with the project that issued them', () => {
    // A background project's workspace is still that project's: dropping its agent's commands
    // because another project is on screen left its list stale until it was next opened.
    const seen: unknown[] = []
    const unsubscribe = subscribeApiWorkspaceCommands((command, projectId) =>
      seen.push({ command, projectId }),
    )
    try {
      const command = { type: 'collection_changed', target: 'request', action: 'save' }
      for (const projectId of ['p', 'other']) handleApiWorkspaceFrame(frame(projectId, command))
      expect(seen).toEqual([
        { command, projectId: 'p' },
        { command, projectId: 'other' },
      ])
    } finally {
      unsubscribe()
    }
  })

  test('ignores malformed frames', () => {
    const seen: unknown[] = []
    const unsubscribe = subscribeApiWorkspaceCommands((command) => seen.push(command))
    try {
      handleApiWorkspaceFrame(frame('p', { nope: true }))
      handleApiWorkspaceFrame(JSON.stringify({ command: { type: 'collection_changed' } }))
      expect(seen).toEqual([])
    } finally {
      unsubscribe()
    }
  })

  test('delivers the agent request lifecycle', () => {
    const seen: unknown[] = []
    const unsubscribe = subscribeApiWorkspaceCommands((command) => seen.push(command))
    try {
      for (const phase of ['started', 'completed']) {
        handleApiWorkspaceFrame(frame('p', { type: 'request_send', name: 'users/get', phase }))
      }
      expect(seen).toEqual([
        { type: 'request_send', name: 'users/get', phase: 'started' },
        { type: 'request_send', name: 'users/get', phase: 'completed' },
      ])
    } finally {
      unsubscribe()
    }
  })
})
