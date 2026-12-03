import { afterAll, beforeAll, expect, test } from 'bun:test'
import { act } from 'react'
import { CanvasProvider } from '@localixai/kit/canvas'
import { registerDom } from '@localixai/kit/testing'
import type { RefProps } from '../../shared/types/app-links'
import { viewOf } from './index'

/** An app link card names the link, says what kind of thing it is, and shows its address. */
let teardown: () => Promise<void>
const actEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
beforeAll(() => {
  teardown = registerDom()
  actEnvironment.IS_REACT_ACT_ENVIRONMENT = true
})
afterAll(async () => {
  await teardown()
  delete actEnvironment.IS_REACT_ACT_ENVIRONMENT
})

async function mount(props: RefProps) {
  const View = viewOf('ref')!.View
  const host = document.createElement('div')
  document.body.append(host)
  const { createRoot } = await import('react-dom/client')
  const root = createRoot(host)
  await act(async () =>
    root.render(
      <CanvasProvider>
        <View
          id="r1"
          props={props}
          width={320}
          height={132}
          selected={false}
          editing={false}
          missing={false}
          projectId="s0"
          stamp={0}
          commit={() => undefined}
          resize={() => undefined}
          stopEditing={() => undefined}
        />
      </CanvasProvider>,
    ),
  )
  return { host, dispose: () => act(async () => root.unmount()) }
}

test('a resource is named by the provider that owns it, and shows its URI', async () => {
  const uri = 'localix://resource/database/conn-1/public/users'
  const view = await mount({ kind: 'resource', token: uri, label: 'users', uri })
  expect(view.host.textContent).toContain('users')
  expect(view.host.textContent).toContain('database')
  expect(view.host.textContent).toContain(uri)
  await view.dispose()
})

test('a link an older board kept reads as its name, its kind and its token', async () => {
  const view = await mount({ kind: 'session', token: '@session:LOCALIX-7', label: '' })
  expect(view.host.textContent).toContain('Session')
  expect(view.host.textContent).toContain('@session:LOCALIX-7')
  await view.dispose()
})
