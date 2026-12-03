import { describe, expect, test } from 'bun:test'
import { callTool, requestRoute, testMiniAppContext } from '@localixai/mini-app-sdk/backend/testing'
import { register } from './index'

const SAVE = 'example_workspace_save_request'

/**
 * The backend tested through what the agent and the surfaces do, on one store: one test per thing a
 * person or the agent does, asserting what they are told back.
 */
describe('Example Workspace', () => {
  test('what the agent saves is on the badge, and a project only sees its own', async () => {
    await using ctx = await testMiniAppContext({ name: 'example-workspace' })
    const app = register(ctx)

    const saved = await callTool(
      app,
      SAVE,
      { name: 'List users', method: 'GET', url: 'https://api.example.com/users' },
      { projectId: 'project-a' },
    )
    expect(saved).toEqual({
      text: expect.stringContaining('Saved "List users".\n1 request saved in this project.'),
      isError: false,
    })

    const badge = await requestRoute(app, 'GET', '/requests', undefined, {
      projectId: 'project-a',
    })
    expect(badge.json).toEqual({
      items: [expect.objectContaining({ name: 'List users', headers: [], body: '' })],
    })
    const other = await requestRoute(app, 'GET', '/requests', undefined, {
      projectId: 'project-b',
    })
    expect(other.json).toEqual({ items: [] })
  })

  test('a tool called outside a project is refused and stores nothing', async () => {
    await using ctx = await testMiniAppContext({ name: 'example-workspace' })
    const app = register(ctx)
    const outside = await callTool(
      app,
      SAVE,
      { name: 'A', method: 'GET', url: 'https://a.test' },
      { projectId: '' },
    )
    expect(outside).toEqual({
      text: 'This tool works inside a project; this call has none.',
      isError: true,
    })
  })

  test('a request saved from a code block is one the agent can read and run', async () => {
    await using ctx = await testMiniAppContext({ name: 'example-workspace' })
    const app = register(ctx)
    const project = { projectId: 'project-a' }
    const added = await requestRoute(
      app,
      'POST',
      '/requests',
      { name: 'Ping', method: 'POST', url: 'https://example.com/ping', body: '{"a":1}' },
      project,
    )
    const [{ id }] = (added.json as { items: { id: string }[] }).items

    const listed = await callTool(app, 'example_workspace_list_requests', {}, project)
    expect(listed.text).toContain(`- Ping: POST https://example.com/ping (id ${id})`)
    const curl = await callTool(app, 'example_workspace_curl_request', { id }, project)
    expect(curl.text).toBe(`curl -sS -i -X POST 'https://example.com/ping' --data-raw '{"a":1}'`)
  })

  test('removing a request, and an id that is not there', async () => {
    await using ctx = await testMiniAppContext({ name: 'example-workspace' })
    const app = register(ctx)
    const project = { projectId: 'project-a' }
    await callTool(app, SAVE, { name: 'A', method: 'GET', url: 'https://a.test' }, project)
    const [{ id }] = (
      (await requestRoute(app, 'GET', '/requests', undefined, project)).json as {
        items: { id: string }[]
      }
    ).items

    const gone = await callTool(app, 'example_workspace_remove_request', { id }, project)
    expect(gone).toEqual({ text: expect.stringContaining('No requests are saved'), isError: false })
    const again = await callTool(app, 'example_workspace_remove_request', { id }, project)
    expect(again.isError).toBe(true)
    expect(again.text).toContain('No saved request has that id')
  })

  test('a method outside the list is refused before anything is stored', async () => {
    await using ctx = await testMiniAppContext({ name: 'example-workspace' })
    const app = register(ctx)
    const project = { projectId: 'project-a' }
    const bad = { name: 'A', method: 'FETCH', url: 'https://a.test' }
    await expect(callTool(app, SAVE, bad, project)).rejects.toThrow()
    expect((await requestRoute(app, 'POST', '/requests', bad, project)).status).toBe(400)
    expect((await requestRoute(app, 'GET', '/requests', undefined, project)).json).toEqual({
      items: [],
    })
  })
})
