import { afterAll, beforeAll, describe, expect, spyOn, test } from 'bun:test'
import '@localixai/kit/testing/host-runtime'
import { registerDom } from '@localixai/kit/testing'
import { miniAppRealtime } from '@localixai/mini-app-sdk/ui/runtime'
import type { WorkItemLike } from '@localixai/mini-app-sdk/ui'

let teardown: () => Promise<void>
let restoreEditor: () => void
let originalFetch: typeof fetch
const realtimeMethods = { ...miniAppRealtime }

beforeAll(async () => {
  teardown = registerDom()
  // Monaco's worker does not load under the DOM preload; the consoles' routing is what is tested.
  const codeEditor = await import('@localixai/kit/code-editor')
  const editor = spyOn(codeEditor, 'CodeEditor').mockImplementation(({ ariaLabel }) => (
    <textarea aria-label={ariaLabel} />
  ))
  restoreEditor = () => editor.mockRestore()
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  Object.assign(miniAppRealtime, {
    onFrame: () => () => {},
    onReconnect: () => () => {},
    onDisconnect: () => () => {},
    request: async () => ({ subscribed: false }),
  })
  originalFetch = globalThis.fetch
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    const body = url.endsWith('/schemas') ? { schemas: {} } : {}
    return new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }) as typeof fetch
})

afterAll(async () => {
  restoreEditor()
  Object.assign(miniAppRealtime, realtimeMethods)
  globalThis.fetch = originalFetch
  await teardown()
})

const consoleItem = (dialect: string): WorkItemLike => ({
  id: `database:console:${dialect}`,
  kind: 'database:console',
  title: `${dialect} console`,
  payload: { connectionId: `conn-${dialect}`, dialect },
})

describe('DbConsoleBody', () => {
  test('without a project, the console says so instead of guessing one', async () => {
    const { act } = await import('react')
    const { createRoot } = await import('react-dom/client')
    const { DbConsoleBody } = await import('./workItemBodies')
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    try {
      await act(async () => {
        root.render(<DbConsoleBody item={consoleItem('redis')} />)
      })
      expect(host.textContent).toContain('Open the database from a project.')
    } finally {
      await act(async () => root.unmount())
      host.remove()
    }
  })

  // Each engine routes to its own console tab, which gets the tab's title.
  test.each([
    ['redis', './KvConsoleTab', 'KvConsoleTab'],
    ['mongodb', './DocConsoleTab', 'DocConsoleTab'],
    ['elasticsearch', './EsConsoleTab', 'EsConsoleTab'],
    ['sqlite', './DbConsoleTab', 'DbConsoleTab'],
  ])('a %s console mounts %s', async (dialect, module, component) => {
    const { act } = await import('react')
    const { createRoot } = await import('react-dom/client')
    const { WorkItemProjectProvider } = await import('@localixai/mini-app-sdk/ui/work-item-project')
    const { DbConsoleBody } = await import('./workItemBodies')
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    const tabs = (await import(module)) as Record<string, (props: { dbLabel?: string }) => unknown>
    const mounted = spyOn(tabs, component).mockImplementation(({ dbLabel }) => (
      <p>{`${component}: ${dbLabel}`}</p>
    ))
    try {
      await act(async () => {
        root.render(
          <WorkItemProjectProvider projectId="project-a">
            <DbConsoleBody item={consoleItem(dialect)} />
          </WorkItemProjectProvider>,
        )
        await import(module)
      })
      expect(host.textContent).toContain(`${component}: ${dialect} console`)
    } finally {
      mounted.mockRestore()
      await act(async () => root.unmount())
      host.remove()
    }
  })
})
