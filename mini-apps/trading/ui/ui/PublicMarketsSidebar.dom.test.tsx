import { afterAll, beforeAll, describe, expect, test } from 'bun:test'

import type { Market } from '../../backend/contracts'
import { registerDom } from '@localixai/kit/testing'

let teardown: () => Promise<void>

beforeAll(() => {
  teardown = registerDom()
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

afterAll(() => teardown())

const MARKET: Market = {
  symbol: 'BTC/USDC:USDC',
  base: 'BTC',
  quote: 'USDC',
  type: 'swap',
  active: true,
  contract: true,
  precision: { price: 1, amount: 0.001 },
  limits: {},
}

describe('a market row', () => {
  test('opens its chart, and its favourite action toggles without opening it', async () => {
    const React = await import('react')
    const { act } = React
    const { createRoot } = await import('react-dom/client')
    const { PublicMarketRow } = await import('./PublicMarketsSidebar')
    const host = document.createElement('div')
    document.body.append(host)
    const root = createRoot(host)
    let opens = 0
    let favouriteToggles = 0

    try {
      await act(async () => {
        root.render(
          <PublicMarketRow
            market={MARKET}
            favourite={false}
            onOpen={() => {
              opens += 1
            }}
            onToggleFavourite={() => {
              favouriteToggles += 1
            }}
            embedded
          />,
        )
      })

      const favouriteButton = host.querySelector<HTMLButtonElement>('[data-market-row-action]')!
      const marketButton = Array.from(host.querySelectorAll<HTMLButtonElement>('button')).find(
        (button) => !button.hasAttribute('data-market-row-action'),
      )!
      // Nothing about a market row is dragged into the chat any more.
      expect(host.querySelector('[draggable="true"]')).toBeNull()

      await act(async () => favouriteButton.click())
      expect(favouriteToggles).toBe(1)
      expect(opens).toBe(0)

      await act(async () => marketButton.click())
      expect(opens).toBe(1)
    } finally {
      await act(async () => root.unmount())
      host.remove()
    }
  })
})
