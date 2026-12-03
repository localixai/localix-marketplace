import { afterEach, describe, expect, test } from 'bun:test'
import type {
  ActionContribution,
  FileEditorContribution,
  ProjectSurfaceContribution,
} from '@localixai/mini-app-sdk/ui'
import { bindMiniAppUiTransport } from '@localixai/mini-app-sdk/ui/transport'
import { recordingMiniAppUiHost } from '@localixai/mini-app-sdk/ui/testing'
import { registerUi } from './register'

/** One test per registration, each against what the host would do with it. */
function registered() {
  const { host, registrations } = recordingMiniAppUiHost()
  registerUi(host)
  return { host, registrations }
}

describe('what Example Workspace registers with the host', () => {
  test('registers once per host, however often the host calls it', () => {
    const { host, registrations } = registered()
    registerUi(host)
    expect(registrations.fileEditors).toHaveLength(1)
    expect(registrations.projectSurfaces).toHaveLength(1)
    const second = registered()
    expect(second.registrations.fileEditors).toHaveLength(1)
  })

  test('opens .http files in its editor, and no other file', () => {
    const [editor] = registered().registrations.fileEditors as FileEditorContribution[]
    const claims = (path: string) => editor!.match(path)
    expect(claims('api/users.http')).toBe(true)
    expect(claims('API/USERS.HTTP')).toBe(true)
    expect(claims('notes/http.md')).toBe(false)
    expect(claims('src/http')).toBe(false)
  })

  test('puts the badge after the project breadcrumb', () => {
    const [surface] = registered().registrations.projectSurfaces as ProjectSurfaceContribution[]
    expect(surface).toMatchObject({ surface: 'breadcrumb.trailing' })
  })
})

describe('the Save requests action on a code block', () => {
  const sent: { path: string; body: unknown }[] = []
  let unbind: (() => void) | undefined
  afterEach(() => {
    unbind?.()
    unbind = undefined
    sent.length = 0
  })
  const action = () => (registered().registrations.actions as ActionContribution[])[0]!
  const code = (text: string) => ({ kind: 'code' as const, language: 'http', text })
  const REQUEST = '### Ping\nGET https://example.com/ping\nAccept: text/plain\n'

  test('shows on a code block that holds a request, and nowhere else', () => {
    const { when } = action()
    const context = (target: Parameters<typeof when>[0]['target']) => ({
      projectId: 'project-a',
      surface: 'file.content',
      target,
    })
    expect(when(context(code(REQUEST)))).toBe(true)
    expect(when(context(code('npm install')))).toBe(false)
    expect(when(context({ kind: 'markdown', block: 'paragraph', markdown: REQUEST }))).toBe(false)
  })

  test('saves every request in the block to the project the block belongs to', async () => {
    unbind = bindMiniAppUiTransport({
      url: (path) => path,
      request: async (path, init) => {
        sent.push({ path, body: JSON.parse(init?.body as string) })
        return Response.json({ items: [] })
      },
    })
    const result = await action().run({
      projectId: 'project a',
      surface: 'file.content',
      target: code(`${REQUEST}\n### Reset\nPOST https://example.com/reset\n`),
    })
    expect(result).toEqual({ message: 'Saved 2 requests' })
    expect(sent.map(({ path }) => path)).toEqual([
      '/rpc/example-workspace/requests?projectId=project%20a',
      '/rpc/example-workspace/requests?projectId=project%20a',
    ])
    expect(sent[0]!.body).toEqual({
      name: 'Ping',
      method: 'GET',
      url: 'https://example.com/ping',
      headers: ['Accept: text/plain'],
      body: '',
    })
  })
})
