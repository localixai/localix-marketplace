import { offerKeyToFocusedSurface } from '@localixai/mini-app-sdk/ui/focus'
import { afterAll, beforeAll, expect, test } from 'bun:test'
import { bindMiniAppUiTransport } from '@localixai/mini-app-sdk/ui/transport'
import { WorkItemProjectProvider } from '@localixai/mini-app-sdk/ui/work-item-project'
import { registerDom } from '@localixai/kit/testing'

import { newGame, replay, type Direction, type Game } from '../shared/game'

let teardown: () => Promise<void>
const actEnvironment = globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
const priorActEnvironment = actEnvironment.IS_REACT_ACT_ENVIRONMENT
beforeAll(() => {
  teardown = registerDom()
  actEnvironment.IS_REACT_ACT_ENVIRONMENT = true
})
afterAll(async () => {
  await teardown()
  if (priorActEnvironment === undefined) delete actEnvironment.IS_REACT_ACT_ENVIRONMENT
  else actEnvironment.IS_REACT_ACT_ENVIRONMENT = priorActEnvironment
})

/** A backend made of the real rules: saved headings are replayed like the route does. */
function fakeBackend() {
  let game: Game = newGame({ id: 'g1', now: 'now', seed: 3 })
  const requests: { path: string; body?: unknown }[] = []
  const unbindTransport = bindMiniAppUiTransport({
    url: (path) => path,
    request: async (path, init) => {
      const body = init?.body ? JSON.parse(init.body as string) : undefined
      requests.push({ path, ...(body ? { body } : {}) })
      if (path.startsWith('/rpc/snake/game/turns'))
        game = replay(game, (body as { headings: Direction[] }).headings)
      return Response.json(game)
    },
  })
  return {
    requests,
    game: () => game,
    unbind: () => unbindTransport(),
  }
}

async function mount() {
  const { act } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const { Workspace } = await import('./Workspace')
  const backend = fakeBackend()
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const dispatch = (event: KeyboardEvent) => offerKeyToFocusedSurface(event)
  window.addEventListener('keydown', dispatch)
  await act(async () =>
    root.render(
      <WorkItemProjectProvider projectId="p1">
        <Workspace active />
      </WorkItemProjectProvider>,
    ),
  )
  return {
    act,
    host,
    backend,
    head: () => host.querySelector('.snake-layer')?.getAttribute('data-head'),
    settle: (ms: number) => act(async () => new Promise((resolve) => setTimeout(resolve, ms))),
    press: (key: string) =>
      act(async () => {
        host
          .querySelector('.snake-board')
          ?.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
      }),
    unmount: async () => {
      await act(async () => root.unmount())
      host.remove()
      window.removeEventListener('keydown', dispatch)
      backend.unbind()
    },
  }
}

test('an arrow key starts the snake in the view, and leaving saves exactly what was played', async () => {
  const view = await mount()
  let saved = false
  try {
    expect(view.host.textContent).toContain('Press an arrow key')
    const start = view.head()
    await view.press('ArrowDown')
    await view.settle(500)
    expect(view.head()).not.toBe(start)
    await view.unmount()
    saved = true
    await new Promise((resolve) => setTimeout(resolve, 0))
    // On a slow machine a periodic save may land before leaving: whatever the batches, together
    // they are exactly what was played, from the first tick on, in order.
    const saves = view.backend.requests
      .filter(({ path }) => path.includes('/game/turns'))
      .map(({ path, body }) => ({ path, ...(body as { fromTick: number; headings: Direction[] }) }))
    expect(saves.length).toBeGreaterThan(0)
    expect(saves.every(({ path }) => path === '/rpc/snake/game/turns?projectId=p1')).toBe(true)
    expect(saves[0]!.fromTick).toBe(0)
    expect(saves[0]!.headings[0]).toBe('down')
    let tick = 0
    for (const save of saves) {
      expect(save.fromTick).toBe(tick)
      tick += save.headings.length
    }
    expect(view.backend.game().tick).toBe(tick)
  } finally {
    if (!saved) await view.unmount()
  }
})
