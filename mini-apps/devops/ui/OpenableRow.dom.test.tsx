import { afterAll, beforeAll, describe, expect, test } from 'bun:test'

import { registerDom } from '@localixai/kit/testing'

let teardown: () => Promise<void>

beforeAll(() => {
  teardown = registerDom()
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

afterAll(() => teardown())

describe('DevOps resource row pointer contract', () => {
  test('child actions keep their clicks; the row surface opens the details', async () => {
    const React = await import('react')
    const { act } = React
    const { createRoot } = await import('react-dom/client')
    const { OpenableRow } = await import('./OpenableRow')
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    let actionClicks = 0
    let opens = 0

    try {
      await act(async () => {
        root.render(
          <OpenableRow
            onOpen={() => {
              opens += 1
            }}
          >
            <span data-testid="meta">api:latest</span>
            <button
              type="button"
              onClick={() => {
                actionClicks += 1
              }}
            >
              Remove
            </button>
          </OpenableRow>,
        )
      })

      const action = host.querySelector<HTMLButtonElement>('button')!
      const meta = host.querySelector<HTMLElement>('[data-testid="meta"]')!

      await act(async () => {
        action.dispatchEvent(
          new PointerEvent('pointerdown', { bubbles: true, clientX: 10, clientY: 10 }),
        )
        action.click()
      })
      expect(actionClicks).toBe(1)
      expect(opens).toBe(0)

      await act(async () => {
        meta.dispatchEvent(
          new PointerEvent('pointerdown', { bubbles: true, clientX: 20, clientY: 20 }),
        )
        meta.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 20, clientY: 20 }))
      })
      expect(opens).toBe(1)
    } finally {
      await act(async () => root.unmount())
      host.remove()
    }
  })
})
