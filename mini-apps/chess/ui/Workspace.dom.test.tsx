import { afterAll, beforeAll, expect, test } from 'bun:test'
import { bindMiniAppUiTransport } from '@localixai/mini-app-sdk/ui/transport'
import { WorkItemProjectProvider } from '@localixai/mini-app-sdk/ui/work-item-project'
import { registerDom } from '@localixai/kit/testing'

import { applyMove, newGame, type Game } from '../shared/game'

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

const AT = '2026-09-26T10:00:00.000Z'

/**
 * A backend made of the real rules: a move from the view is played and records that the chat was
 * woken; `agentPlays` is the agent's tool landing between two polls.
 */
function fakeBackend(unreachable?: string) {
  let game: Game = newGame({ id: 'g1', you: 'white', now: AT })
  const requests: { path: string; body?: unknown }[] = []
  const unbindTransport = bindMiniAppUiTransport({
    url: (path) => path,
    request: async (path, init) => {
      const body = init?.body ? JSON.parse(init.body as string) : undefined
      requests.push({ path, ...(body ? { body } : {}) })
      if (path.startsWith('/rpc/chess/game/move')) {
        const moved = applyMove(game, (body as { move: string }).move, 'you', AT)
        const since = new Date().toISOString()
        game = {
          ...moved,
          waiting: unreachable
            ? { since, status: 'unreachable', reason: unreachable }
            : { since, status: 'thinking' },
        }
      }
      return Response.json(game)
    },
  })
  return {
    requests,
    agentPlays: (move: string) => {
      game = applyMove(game, move, 'agent', AT)
    },
    unbind: () => unbindTransport(),
  }
}

async function mount(projectId: string | null, unreachable?: string) {
  const { act } = await import('react')
  const { createRoot } = await import('react-dom/client')
  const { Workspace } = await import('./Workspace')
  const backend = fakeBackend(unreachable)
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const render = (active = true) =>
    act(async () =>
      root.render(
        <WorkItemProjectProvider projectId={projectId}>
          <Workspace active={active} />
        </WorkItemProjectProvider>,
      ),
    )
  await render()
  const square = (name: string) => host.querySelector<HTMLButtonElement>(`[aria-label^="${name}:"]`)
  return {
    act,
    host,
    backend,
    square,
    click: (name: string) => act(async () => square(name)!.click()),
    poll: async () => {
      await render(false)
      await render(true)
    },
    unmount: async () => {
      await act(async () => root.unmount())
      host.remove()
      backend.unbind()
    },
  }
}

test('two clicks play a move, wake the board’s own project, and the agent’s reply lands', async () => {
  const view = await mount('p1')
  try {
    expect(view.host.querySelector('h1')?.textContent).toBe('Chess')
    expect(view.host.textContent).toContain('Your turn')
    expect(view.square('e2')?.getAttribute('aria-label')).toBe('e2: white pawn')

    await view.click('e2')
    expect(view.square('e4')?.querySelector('.chess-target')).not.toBeNull()
    expect(view.square('e5')?.getAttribute('aria-disabled')).toBe('true')
    await view.click('e4')

    expect(view.backend.requests.filter(({ path }) => path.includes('/game/move'))).toEqual([
      { path: '/rpc/chess/game/move?projectId=p1', body: { move: 'e2e4' } },
    ])
    expect(view.backend.requests.every(({ path }) => path.endsWith('projectId=p1'))).toBe(true)
    expect(view.host.textContent).toContain('Thinking')

    view.backend.agentPlays('e5')
    await view.poll()

    expect(view.square('e5')?.getAttribute('aria-label')).toBe('e5: black pawn')
    expect(view.host.querySelector('[aria-live="polite"]')?.textContent).toContain(
      'The agent played e5.',
    )
  } finally {
    await view.unmount()
  }
})

test('a board that belongs to no project says so, and asks the server nothing', async () => {
  const view = await mount(null)
  try {
    expect(view.host.textContent).toContain('Open the board in a project')
    expect(view.backend.requests).toEqual([])
  } finally {
    await view.unmount()
  }
})

test('the control row holds the new game beside the status', async () => {
  const view = await mount('p1')
  try {
    expect(view.host.querySelector('[aria-label="New game"]')).not.toBeNull()
    expect(view.host.textContent).toContain('You play White')
    expect(view.host.textContent).not.toContain('Agent plays')
  } finally {
    await view.unmount()
  }
})

test('an agent that did not move says why over the board, without moving the control row', async () => {
  const view = await mount('p1', 'This app cannot wake a chat.')
  try {
    const row = view.host.querySelector('[data-slot="game-control-row"]')!
    await view.click('e2')
    await view.click('e4')

    const problem = view.host.querySelector('[data-slot="game-problem"]')!
    expect(problem.getAttribute('role')).toBe('alert')
    expect(problem.textContent).toContain('The agent did not move')
    expect(problem.textContent).toContain('This app cannot wake a chat.')
    // The card sits over the board, never in the row above it.
    expect(row.contains(problem)).toBe(false)

    const button = (label: string) =>
      Array.from(problem.querySelectorAll('button')).find((b) => b.textContent?.includes(label))
    await view.act(async () => button('Ask again')!.click())
    expect(view.backend.requests.some(({ path }) => path.includes('/game/remind'))).toBe(true)
  } finally {
    await view.unmount()
  }
})
